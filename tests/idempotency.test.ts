import { beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db";
import { idempotencyKeys, workspaces } from "@/db/schema";
import { claimOnce, finishOnce, newRequestId, releaseOnce } from "@/lib/idempotency";

describe("um pedido por formulário", () => {
  let db: Db;
  let a: string;
  let b: string;
  beforeAll(async () => {
    db = await createPgliteDb("memory");
    [{ id: a }, { id: b }] = await db.insert(workspaces).values([{ name: "A" }, { name: "B" }]).returning();
  });

  it("o primeiro executa; o repetido recebe o resultado do primeiro", async () => {
    const id = newRequestId();
    const first = await claimOnce(db, a, "checkout", id);
    expect(first.first).toBe(true);
    expect(await claimOnce(db, a, "checkout", id)).toEqual({ first: false, result: null }); // primeiro ainda em andamento
    if (first.first) await finishOnce(db, first.key, "https://checkout.stripe.com/c/pay/cs_test_1");
    expect(await claimOnce(db, a, "checkout", id)).toEqual({ first: false, result: "https://checkout.stripe.com/c/pay/cs_test_1" });
  });

  it("dois cliques ao mesmo tempo: só um executa", async () => {
    const id = newRequestId();
    const results = await Promise.all(Array.from({ length: 5 }, () => claimOnce(db, a, "checkout", id)));
    expect(results.filter((r) => r.first)).toHaveLength(1);
  });

  it("falhou: libera o código para tentar de novo", async () => {
    const id = newRequestId();
    const first = await claimOnce(db, a, "novo-cliente", id);
    if (first.first) await releaseOnce(db, first.key);
    expect((await claimOnce(db, a, "novo-cliente", id)).first).toBe(true);
  });

  it("o mesmo código em ações ou contas diferentes não se mistura", async () => {
    const id = newRequestId();
    expect((await claimOnce(db, a, "renovar", id)).first).toBe(true);
    expect((await claimOnce(db, a, "nova-chave", id)).first).toBe(true);
    expect((await claimOnce(db, b, "renovar", id)).first).toBe(true);
  });

  it("formulário sem código válido não executa nada", async () => {
    expect(await claimOnce(db, a, "checkout", "")).toEqual({ first: false, result: null });
    expect(await claimOnce(db, a, "checkout", "abc'; drop table x")).toEqual({ first: false, result: null });
  });

  it("apaga códigos com mais de 2 dias", async () => {
    const old = new Date(Date.now() - 3 * 24 * 3_600_000);
    await claimOnce(db, a, "renovar", newRequestId(), old);
    await claimOnce(db, a, "renovar", newRequestId());
    const rows = await db.select().from(idempotencyKeys);
    expect(rows.every((r) => r.createdAt.getTime() > old.getTime())).toBe(true);
  });
});
