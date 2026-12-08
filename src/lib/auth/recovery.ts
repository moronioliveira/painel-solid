/** Esqueci a senha e confirmação de e-mail. */
import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { appUrl, sendEmail } from "../email/send";
import { resetPasswordEmail, verifyEmail } from "../email/templates";
import { hashPassword, MIN_PASSWORD } from "./password";
import { consumeEmailToken, createEmailToken, revokeEmailTokens } from "./tokens";

const HOUR = 3_600_000;
/** Intervalo mínimo entre dois e-mails do mesmo tipo para a mesma pessoa (evita clique duplo e abuso). */
export const RESEND_GAP_MS = 60_000;
const MAX_RESETS_PER_EMAIL_HOUR = 3;
const MAX_RESETS_PER_ORIGIN_HOUR = 10;

/** Pedidos recentes de uma chave de limite (reaproveita a tabela de tentativas de login). */
async function recent(db: Db, key: string, sinceMs: number, now: Date) {
  const rows = await db
    .select({ at: loginAttempts.createdAt })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, key.slice(0, 320)), gte(loginAttempts.createdAt, new Date(now.getTime() - sinceMs))))
    .orderBy(desc(loginAttempts.createdAt));
  return { count: rows.length, last: rows[0]?.at ?? null };
}

const mark = (db: Db, key: string, now: Date) => db.insert(loginAttempts).values({ email: key.slice(0, 320), createdAt: now });

export type ResetRequest = "sent" | "throttled" | "no_account" | "send_failed";

/**
 * Pede o link de troca de senha. A tela mostra a mesma mensagem em todos os casos, para não revelar
 * quais e-mails têm conta. Pedidos repetidos dentro de 1 minuto não mandam outro e-mail.
 */
export async function requestPasswordReset(db: Db, emailRaw: string, origin: string, now = new Date()): Promise<ResetRequest> {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 320) return "no_account";
  const byEmail = await recent(db, `reset:${email}`, HOUR, now);
  const byOrigin = await recent(db, `reset-ip:${origin}`, HOUR, now);
  if (
    byEmail.count >= MAX_RESETS_PER_EMAIL_HOUR ||
    byOrigin.count >= MAX_RESETS_PER_ORIGIN_HOUR ||
    (byEmail.last && now.getTime() - byEmail.last.getTime() < RESEND_GAP_MS)
  ) {
    return "throttled";
  }
  await mark(db, `reset:${email}`, now);
  await mark(db, `reset-ip:${origin}`, now);

  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!user) return "no_account";
  const raw = await createEmailToken(db, user.id, "reset", now);
  const sent = await sendEmail({ to: email, ...resetPasswordEmail(`${appUrl()}/redefinir-senha/${raw}`) });
  return sent.ok ? "sent" : "send_failed";
}

export type ResetResult = { ok: true; userId: string } | { ok: false; reason: "weak_password" | "mismatch" | "invalid_link" };

/** Troca a senha pelo link. A senha é conferida antes de gastar o link; o link vale uma vez. */
export async function resetPassword(db: Db, raw: string, password: string, confirm: string, now = new Date()): Promise<ResetResult> {
  if (password.length < MIN_PASSWORD || password.length > 200) return { ok: false, reason: "weak_password" };
  if (password !== confirm) return { ok: false, reason: "mismatch" };
  const userId = await consumeEmailToken(db, raw, "reset", now);
  if (!userId) return { ok: false, reason: "invalid_link" };
  const passwordHash = await hashPassword(password);
  // Quem pediu a troca pelo e-mail provou que é dono dele.
  await db
    .update(users)
    .set({ passwordHash, passwordChangedAt: now, emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, ${now.toISOString()}::timestamptz)` })
    .where(eq(users.id, userId));
  await revokeEmailTokens(db, userId, "reset", now);
  return { ok: true, userId };
}

/** Manda o link de confirmação de e-mail (no máximo um por minuto). */
export async function sendVerification(db: Db, userId: string, now = new Date()): Promise<"sent" | "throttled" | "already" | "send_failed"> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return "send_failed";
  if (user.emailVerifiedAt) return "already";
  const last = await recent(db, `verify:${userId}`, RESEND_GAP_MS, now);
  if (last.count > 0) return "throttled";
  await mark(db, `verify:${userId}`, now);
  const raw = await createEmailToken(db, userId, "verify", now);
  const sent = await sendEmail({ to: user.email, ...verifyEmail(user.name, `${appUrl()}/confirmar-email/${raw}`) });
  return sent.ok ? "sent" : "send_failed";
}

/** Confirma o e-mail pelo link. Link repetido de quem já confirmou também dá certo. */
export async function confirmEmail(db: Db, raw: string, now = new Date()): Promise<boolean> {
  const userId = await consumeEmailToken(db, raw, "verify", now);
  if (!userId) return false;
  await db.update(users).set({ emailVerifiedAt: now }).where(eq(users.id, userId));
  await revokeEmailTokens(db, userId, "verify", now);
  return true;
}

/** A sessão foi criada antes da última troca de senha? Então não vale mais (1 s de folga: a sessão nova nasce no mesmo segundo). */
export const sessionRevoked = (issuedAtSeconds: number | undefined, passwordChangedAt: Date | null) =>
  !!passwordChangedAt && (issuedAtSeconds ?? 0) * 1000 < passwordChangedAt.getTime() - 1000;
