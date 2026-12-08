import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db";
import { emailLog, users, workspaces } from "@/db/schema";
import { checkLogin, signUp } from "@/lib/auth/login";
import { confirmEmail, requestPasswordReset, resetPassword, sendVerification, sessionRevoked } from "@/lib/auth/recovery";
import { consumeEmailToken, createEmailToken } from "@/lib/auth/tokens";
import { notifyPaymentFailed, runDailyEmails } from "@/lib/email/lifecycle";
import { setTransportForTests, type Email } from "@/lib/email/send";

let db: Db;
let outbox: Email[] = [];
const linkIn = (e: Email, path: string) => e.text.match(new RegExp(`${path}/([A-Za-z0-9_-]+)`))?.[1] ?? "";

beforeAll(async () => {
  db = await createPgliteDb("memory");
  setTransportForTests(async (e) => {
    outbox.push(e);
    return { ok: true, id: `t${outbox.length}` };
  });
});
afterAll(() => setTransportForTests(null));
beforeEach(() => {
  outbox = [];
});

const t0 = new Date("2026-12-08T12:00:00Z");
const later = (ms: number) => new Date(t0.getTime() + ms);

async function account(email: string, now = t0) {
  const r = await signUp(db, { name: "Ana Souza", email, password: "senha-antiga-123", workspaceName: "Ana Ads", termsVersion: "teste" }, `ip-${email}`, now);
  if (!r.ok) throw new Error(r.reason);
  return r.userId;
}

describe("esqueci a senha", () => {
  it("manda um link que troca a senha uma única vez e encerra sessões antigas", async () => {
    const userId = await account("ana@exemplo.com");
    expect(await requestPasswordReset(db, "ANA@exemplo.com ", "1.1.1.1", t0)).toBe("sent");
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe("ana@exemplo.com");
    const token = linkIn(outbox[0], "redefinir-senha");

    // Senha fraca não gasta o link.
    expect(await resetPassword(db, token, "curta", "curta", later(60_000))).toEqual({ ok: false, reason: "weak_password" });
    expect(await resetPassword(db, token, "senha-nova-1234", "outra-senha-123", later(60_000))).toEqual({ ok: false, reason: "mismatch" });
    expect(await resetPassword(db, token, "senha-nova-1234", "senha-nova-1234", later(60_000))).toEqual({ ok: true, userId });
    // Segundo uso do mesmo link (clique duplo, reenvio): recusado.
    expect(await resetPassword(db, token, "outra-senha-999", "outra-senha-999", later(61_000))).toEqual({ ok: false, reason: "invalid_link" });

    expect((await checkLogin(db, "ana@exemplo.com", "senha-nova-1234", later(120_000))).ok).toBe(true);
    expect((await checkLogin(db, "ana@exemplo.com", "senha-antiga-123", later(120_000))).ok).toBe(false);
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    expect(sessionRevoked(Math.floor(t0.getTime() / 1000), u.passwordChangedAt)).toBe(true);
    expect(sessionRevoked(Math.floor(later(60_000).getTime() / 1000), u.passwordChangedAt)).toBe(false);
    expect(u.emailVerifiedAt).not.toBeNull(); // quem recebeu o link provou que é dono do e-mail
  });

  it("clique duplo no pedido manda um e-mail só; e há limite por hora", async () => {
    await account("bia@exemplo.com");
    expect(await requestPasswordReset(db, "bia@exemplo.com", "2.2.2.2", t0)).toBe("sent");
    expect(await requestPasswordReset(db, "bia@exemplo.com", "2.2.2.2", later(1_000))).toBe("throttled");
    expect(await requestPasswordReset(db, "bia@exemplo.com", "2.2.2.2", later(61_000))).toBe("sent");
    expect(await requestPasswordReset(db, "bia@exemplo.com", "2.2.2.2", later(122_000))).toBe("sent");
    expect(await requestPasswordReset(db, "bia@exemplo.com", "2.2.2.2", later(183_000))).toBe("throttled"); // 3 por hora
    expect(outbox).toHaveLength(3);
  });

  it("e-mail sem conta não manda nada (e a tela responde igual)", async () => {
    expect(await requestPasswordReset(db, "ninguem@exemplo.com", "3.3.3.3", t0)).toBe("no_account");
    expect(outbox).toHaveLength(0);
  });

  it("link vence em 1 hora e não serve para outro tipo", async () => {
    const userId = await account("caio@exemplo.com");
    const raw = await createEmailToken(db, userId, "reset", t0);
    expect(await consumeEmailToken(db, raw, "verify", t0)).toBeNull();
    expect(await consumeEmailToken(db, raw, "reset", later(61 * 60_000))).toBeNull();
  });

  it("dois cliques ao mesmo tempo no link: um uso", async () => {
    const userId = await account("duda@exemplo.com");
    const raw = await createEmailToken(db, userId, "reset", t0);
    const results = await Promise.all([1, 2, 3].map(() => consumeEmailToken(db, raw, "reset", t0)));
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});

describe("confirmação de e-mail", () => {
  it("manda no máximo um link por minuto e confirma pelo link", async () => {
    const userId = await account("eva@exemplo.com");
    expect(await sendVerification(db, userId, t0)).toBe("sent");
    expect(await sendVerification(db, userId, later(5_000))).toBe("throttled");
    expect(outbox).toHaveLength(1);
    expect(outbox[0].subject).toContain("Confirme o seu e-mail");
    expect(await confirmEmail(db, linkIn(outbox[0], "confirmar-email"), later(10_000))).toBe(true);
    expect(await confirmEmail(db, linkIn(outbox[0], "confirmar-email"), later(11_000))).toBe(false);
    expect(await sendVerification(db, userId, later(120_000))).toBe("already");
  });
});

describe("e-mails automáticos", () => {
  it("teste acabando e teste encerrado saem uma vez só, e não para quem assinou", async () => {
    const DAY = 86_400_000;
    const trial = async (name: string, endsIn: number, plan = "free") => {
      const [ws] = await db.insert(workspaces).values({ name, plan, trialEndsAt: later(endsIn) }).returning();
      await db.insert(users).values({ workspaceId: ws.id, email: `${name}@exemplo.com`, name, passwordHash: "x" });
      return ws.id;
    };
    await trial("acaba", 2 * DAY);
    await trial("acabou", -DAY);
    await trial("assinou", 2 * DAY, "pro");
    await trial("longe", 10 * DAY);

    expect(await runDailyEmails(db, t0)).toEqual({ trialEnding: 1, trialEnded: 1 });
    expect(outbox.map((e) => [e.to, e.subject]).sort()).toEqual([
      ["acaba@exemplo.com", "O seu teste do Pro termina em 2 dias"],
      ["acabou@exemplo.com", "O seu teste do Pro terminou"],
    ]);
    // A rotina rodou de novo (ou duas vezes no mesmo dia): nada repetido.
    expect(await runDailyEmails(db, later(3_600_000))).toEqual({ trialEnding: 0, trialEnded: 0 });
    expect(outbox).toHaveLength(2);
  });

  it("cobrança recusada: um aviso por período, mesmo com aviso repetido da Stripe", async () => {
    const [ws] = await db.insert(workspaces).values({ name: "pagante" }).returning();
    await db.insert(users).values({ workspaceId: ws.id, email: "pagante@exemplo.com", name: "P", passwordHash: "x" });
    expect(await notifyPaymentFailed(db, ws.id, "sub_9", 1_800_000_000, t0)).toBe(1);
    expect(await notifyPaymentFailed(db, ws.id, "sub_9", 1_800_000_000, t0)).toBe(0);
    expect(await notifyPaymentFailed(db, ws.id, "sub_9", 1_802_592_000, t0)).toBe(1); // período seguinte
    expect(outbox).toHaveLength(2);
  });

  it("se o envio falhar, o aviso fica liberado para a próxima rodada", async () => {
    const [ws] = await db.insert(workspaces).values({ name: "falha" }).returning();
    await db.insert(users).values({ workspaceId: ws.id, email: "falha@exemplo.com", name: "F", passwordHash: "x" });
    setTransportForTests(async () => ({ ok: false, reason: "fora do ar" }));
    expect(await notifyPaymentFailed(db, ws.id, "sub_f", 1, t0)).toBe(0);
    expect(await db.select().from(emailLog).where(eq(emailLog.workspaceId, ws.id))).toHaveLength(0);
    setTransportForTests(async (e) => {
      outbox.push(e);
      return { ok: true, id: "ok" };
    });
    expect(await notifyPaymentFailed(db, ws.id, "sub_f", 1, t0)).toBe(1);
  });
});
