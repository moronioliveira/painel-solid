/**
 * E-mails automáticos da conta: teste acabando, teste encerrado e pagamento recusado.
 * Cada aviso tem uma chave única em email_log, então sai uma vez só, mesmo que a rotina rode de novo
 * ou que a Stripe repita o aviso.
 */
import { and, eq, gt, lte } from "drizzle-orm";
import type { Db } from "@/db";
import { emailLog, users, workspaces } from "@/db/schema";
import { todayInTz } from "../dates";
import { effectivePlan } from "../plans";
import { appUrl, sendEmail } from "./send";
import { paymentFailedEmail, trialEndedEmail, trialEndingEmail } from "./templates";

type Built = { subject: string; html: string; text: string };

/** Envia para as pessoas da conta, só se a chave ainda não foi usada. Se nenhum envio der certo, libera a chave para a próxima tentativa. */
export async function sendOnce(db: Db, workspaceId: string, kind: string, dedupeKey: string, build: () => Built, now = new Date()): Promise<number> {
  const claimed = await db
    .insert(emailLog)
    .values({ workspaceId, kind, dedupeKey, sentAt: now })
    .onConflictDoNothing()
    .returning({ id: emailLog.id });
  if (claimed.length === 0) return 0;
  const recipients = await db.select({ email: users.email }).from(users).where(eq(users.workspaceId, workspaceId));
  const email = build();
  let sent = 0;
  for (const r of recipients) if ((await sendEmail({ to: r.email, ...email })).ok) sent++;
  if (sent === 0) await db.delete(emailLog).where(eq(emailLog.id, claimed[0].id));
  return sent;
}

const DAY = 86_400_000;
/** Quantos dias antes do fim do teste sai o aviso. */
export const TRIAL_WARNING_DAYS = 3;

/** Rotina diária (Vercel Cron): avisos de teste acabando e de teste encerrado, só para quem não assinou. */
export async function runDailyEmails(db: Db, now = new Date()): Promise<{ trialEnding: number; trialEnded: number }> {
  const plansUrl = `${appUrl()}/conta#plano`;
  const out = { trialEnding: 0, trialEnded: 0 };

  const ending = await db
    .select()
    .from(workspaces)
    .where(and(gt(workspaces.trialEndsAt, now), lte(workspaces.trialEndsAt, new Date(now.getTime() + TRIAL_WARNING_DAYS * DAY))));
  for (const ws of ending) {
    const plan = effectivePlan(ws, now, todayInTz(ws.timezone, now));
    if (plan.source !== "trial") continue; // já assinou
    const day = ws.trialEndsAt!.toISOString().slice(0, 10);
    const sent = await sendOnce(db, ws.id, "trial-ending", `trial-ending:${ws.id}:${day}`, () => trialEndingEmail(plan.trialDaysLeft ?? 1, plansUrl), now);
    if (sent) out.trialEnding++;
  }

  // Encerrados nos últimos 3 dias (a rotina pode ter falhado num dia; a chave evita repetir).
  const ended = await db
    .select()
    .from(workspaces)
    .where(and(lte(workspaces.trialEndsAt, now), gt(workspaces.trialEndsAt, new Date(now.getTime() - 3 * DAY))));
  for (const ws of ended) {
    const plan = effectivePlan(ws, now, todayInTz(ws.timezone, now));
    if (plan.source !== "free") continue; // assinou
    const day = ws.trialEndsAt!.toISOString().slice(0, 10);
    const sent = await sendOnce(db, ws.id, "trial-ended", `trial-ended:${ws.id}:${day}`, () => trialEndedEmail(plansUrl), now);
    if (sent) out.trialEnded++;
  }
  return out;
}

/** Cobrança recusada: um aviso por período da assinatura. */
export async function notifyPaymentFailed(db: Db, workspaceId: string, subscriptionId: string, periodStart: number, now = new Date()): Promise<number> {
  return sendOnce(db, workspaceId, "payment-failed", `payment-failed:${subscriptionId}:${periodStart}`, () => paymentFailedEmail(`${appUrl()}/conta#plano`), now);
}
