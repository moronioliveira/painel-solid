import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db";
import { workspaces } from "@/db/schema";
import { handleStripeEvent, PRICE_LOOKUP, subscriptionState, syncSubscription } from "@/lib/billing";

const PERIOD_START = Date.UTC(2026, 11, 7) / 1000; // 07/12/2026
const PERIOD_END = Date.UTC(2027, 0, 7) / 1000; // 07/01/2027

function sub(o: { id?: string; status?: Stripe.Subscription.Status; lookup?: string | null; workspaceId?: string; customer?: string } = {}) {
  return {
    id: o.id ?? "sub_1",
    status: o.status ?? "active",
    metadata: (o.workspaceId ? { workspaceId: o.workspaceId } : {}) as Stripe.Metadata,
    customer: o.customer ?? "cus_1",
    items: {
      data: [
        {
          current_period_start: PERIOD_START,
          current_period_end: PERIOD_END,
          price: { lookup_key: o.lookup === undefined ? PRICE_LOOKUP.pro : o.lookup } as Stripe.Price,
        },
      ],
    },
  };
}

describe("plano dado pela assinatura", () => {
  it("ativa ou em teste: plano do preço até o fim do período", () => {
    expect(subscriptionState(sub())).toEqual({ plan: "pro", planUntil: "2027-01-07" });
    expect(subscriptionState(sub({ status: "trialing", lookup: PRICE_LOOKUP.studio }))).toEqual({ plan: "studio", planUntil: "2027-01-07" });
  });
  it("pagamento atrasado: vale só até o início do período não pago (mais a tolerância do painel)", () => {
    expect(subscriptionState(sub({ status: "past_due" }))).toEqual({ plan: "pro", planUntil: "2026-12-07" });
  });
  it.each(["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"] as const)("%s vira Grátis", (status) => {
    expect(subscriptionState(sub({ status }))).toEqual({ plan: "free", planUntil: null });
  });
  it("preço desconhecido não libera plano", () => {
    expect(subscriptionState(sub({ lookup: "outro_preco" }))).toEqual({ plan: "free", planUntil: null });
  });
});

describe("sincronização com a conta", () => {
  let db: Db;
  let wsId: string;
  beforeAll(async () => {
    db = await createPgliteDb("memory");
    [{ id: wsId }] = await db.insert(workspaces).values({ name: "Freela" }).returning();
  });
  const ws = async () => (await db.select().from(workspaces).where(eq(workspaces.id, wsId)))[0];

  it("assinatura nova libera o plano e guarda os ids da Stripe", async () => {
    expect(await syncSubscription(db, sub({ workspaceId: wsId }))).toBe(wsId);
    expect(await ws()).toMatchObject({ plan: "pro", planUntil: "2027-01-07", stripeSubscriptionId: "sub_1", stripeStatus: "active", stripeCustomerId: "cus_1" });
  });
  it("acha a conta pelo cliente da Stripe quando não há metadata", async () => {
    await syncSubscription(db, sub({ lookup: PRICE_LOOKUP.studio }));
    expect((await ws()).plan).toBe("studio");
  });
  it("evento atrasado de uma assinatura antiga cancelada não derruba a atual", async () => {
    await syncSubscription(db, sub({ id: "sub_antiga", status: "canceled", workspaceId: wsId }));
    expect(await ws()).toMatchObject({ plan: "studio", stripeSubscriptionId: "sub_1" });
  });
  it("cancelamento da assinatura atual volta para o Grátis", async () => {
    await syncSubscription(db, sub({ status: "canceled", workspaceId: wsId }));
    expect(await ws()).toMatchObject({ plan: "free", planUntil: null, stripeStatus: "canceled" });
  });
  it("conta desconhecida não quebra", async () => {
    expect(await syncSubscription(db, sub({ customer: "cus_outro" }))).toBeNull();
  });

  it("webhook assinado: confere a assinatura e sincroniza pela versão atual da assinatura", async () => {
    const stripe = new Stripe("sk_test_falso");
    const secret = "whsec_teste";
    const payload = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { object: "checkout.session", subscription: "sub_2" } } });
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    const event = stripe.webhooks.constructEvent(payload, header, secret);
    const fetched: string[] = [];
    const result = await handleStripeEvent(db, event, async (id) => {
      fetched.push(id);
      return sub({ id, workspaceId: wsId });
    });
    expect(result).toBe("synced");
    expect(fetched).toEqual(["sub_2"]);
    expect(await ws()).toMatchObject({ plan: "pro", stripeSubscriptionId: "sub_2" });
    expect(() => stripe.webhooks.constructEvent(payload, header, "whsec_outro")).toThrow();
  });
  it("evento que não é de assinatura é ignorado", async () => {
    expect(await handleStripeEvent(db, { type: "invoice.paid", data: { object: {} } } as Stripe.Event, async () => sub())).toBe("ignored");
  });
});
