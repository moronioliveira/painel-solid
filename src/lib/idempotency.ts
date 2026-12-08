/**
 * Idempotência das ações: cada formulário leva um código único (requestId). O primeiro pedido com aquele
 * código executa; os seguintes (clique duplo, reenvio) recebem o resultado do primeiro, sem repetir nada.
 */
import { randomUUID } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import type { Db } from "@/db";
import { idempotencyKeys } from "@/db/schema";

/** Por quanto tempo um código usado é lembrado. */
const KEEP_MS = 2 * 24 * 3_600_000;

export const newRequestId = () => randomUUID();

const isRequestId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export type Claim =
  | { first: true; key: string }
  /** Pedido repetido. `result` é null enquanto o primeiro ainda está em andamento (ou se falhou sem resultado). */
  | { first: false; result: string | null };

/**
 * Reserva o código para esta ação. `scope` separa ações diferentes (ex.: "checkout", "novo-cliente").
 * Sem código válido, recusa como repetido: formulário sem código não deve executar nada.
 */
export async function claimOnce(db: Db, workspaceId: string, scope: string, requestId: string, now = new Date()): Promise<Claim> {
  if (!isRequestId(requestId)) return { first: false, result: null };
  const key = `${workspaceId}:${scope}:${requestId}`;
  const inserted = await db
    .insert(idempotencyKeys)
    .values({ key, workspaceId, createdAt: now })
    .onConflictDoNothing()
    .returning({ key: idempotencyKeys.key });
  if (inserted.length > 0) {
    await db.delete(idempotencyKeys).where(lt(idempotencyKeys.createdAt, new Date(now.getTime() - KEEP_MS)));
    return { first: true, key };
  }
  const [row] = await db
    .select({ result: idempotencyKeys.result })
    .from(idempotencyKeys)
    .where(and(eq(idempotencyKeys.key, key), eq(idempotencyKeys.workspaceId, workspaceId)));
  return { first: false, result: row?.result ?? null };
}

/** Guarda o que o primeiro pedido produziu, para os repetidos receberem o mesmo. */
export async function finishOnce(db: Db, key: string, result: string): Promise<void> {
  await db.update(idempotencyKeys).set({ result }).where(eq(idempotencyKeys.key, key));
}

/** Libera o código quando a ação falhou, para a pessoa poder tentar de novo com o mesmo formulário. */
export async function releaseOnce(db: Db, key: string): Promise<void> {
  await db.delete(idempotencyKeys).where(eq(idempotencyKeys.key, key));
}
