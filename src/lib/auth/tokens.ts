/** Códigos dos links enviados por e-mail. O código só existe no link; no banco fica o hash. */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import { emailTokens } from "@/db/schema";

export type TokenPurpose = "reset" | "verify";

export const TOKEN_TTL_MS: Record<TokenPurpose, number> = { reset: 60 * 60_000, verify: 7 * 24 * 3_600_000 };

const hash = (raw: string) => createHash("sha256").update(raw).digest("hex");

export async function createEmailToken(db: Db, userId: string, purpose: TokenPurpose, now = new Date()): Promise<string> {
  const raw = randomBytes(32).toString("base64url");
  await db.insert(emailTokens).values({ tokenHash: hash(raw), userId, purpose, expiresAt: new Date(now.getTime() + TOKEN_TTL_MS[purpose]), createdAt: now });
  return raw;
}

/** Usa o link: devolve o usuário se o código existe, é desse tipo, não venceu e nunca foi usado. Atômico: dois cliques, um uso. */
export async function consumeEmailToken(db: Db, raw: string, purpose: TokenPurpose, now = new Date()): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(raw)) return null;
  const [row] = await db
    .update(emailTokens)
    .set({ usedAt: now })
    .where(and(eq(emailTokens.tokenHash, hash(raw)), eq(emailTokens.purpose, purpose), isNull(emailTokens.usedAt), gt(emailTokens.expiresAt, now)))
    .returning({ userId: emailTokens.userId });
  return row?.userId ?? null;
}

/** O link ainda serve? (para mostrar o formulário só quando faz sentido; o uso de verdade é o consume). */
export async function isEmailTokenValid(db: Db, raw: string, purpose: TokenPurpose, now = new Date()): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(raw)) return false;
  const [row] = await db
    .select({ h: emailTokens.tokenHash })
    .from(emailTokens)
    .where(and(eq(emailTokens.tokenHash, hash(raw)), eq(emailTokens.purpose, purpose), isNull(emailTokens.usedAt), gt(emailTokens.expiresAt, now)));
  return !!row;
}

/** Invalida os outros links pendentes desse tipo (ex.: depois de trocar a senha). */
export async function revokeEmailTokens(db: Db, userId: string, purpose: TokenPurpose, now = new Date()): Promise<void> {
  await db
    .update(emailTokens)
    .set({ usedAt: now })
    .where(and(eq(emailTokens.userId, userId), eq(emailTokens.purpose, purpose), isNull(emailTokens.usedAt)));
}
