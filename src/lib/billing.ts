/**
 * Cobrança pela Stripe: checkout da assinatura, portal do assinante e sincronização do plano pelo webhook.
 * O plano de cada conta vem da assinatura (preço identificado pela lookup key) e vale até o fim do período pago.
 * Variáveis: STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET. Os preços são criados com `npm run stripe:setup`.
 */
import { and, eq, isNull } from "drizzle-orm";
import Stripe from "stripe";
import type { Db } from "@/db";
import { users, workspaces, type Workspace } from "@/db/schema";
import { PLANS, type PlanKey } from "./plans";
import { notifyPaymentFailed } from "./email/lifecycle";

export type PaidPlan = Exclude<PlanKey, "free">;

/** Identificador fixo de cada preço na Stripe (o mesmo no modo de teste e no real). */
export const PRICE_LOOKUP: Record<PaidPlan, string> = { pro: "painel_pro_mensal", studio: "painel_studio_mensal" };

export const isPaidPlan = (s: unknown): s is PaidPlan => s === "pro" || s === "studio";

export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY?.trim();

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("STRIPE_SECRET_KEY não configurada.");
  client ??= new Stripe(key);
  return client;
}

export function planFromLookupKey(key: string | null | undefined): PaidPlan | null {
  if (key === PRICE_LOOKUP.pro) return "pro";
  if (key === PRICE_LOOKUP.studio) return "studio";
  return null;
}

const isoDay = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString().slice(0, 10);

type SubLike = Pick<Stripe.Subscription, "id" | "status" | "metadata"> & {
  customer: string | { id: string };
  items: { data: Pick<Stripe.SubscriptionItem, "current_period_start" | "current_period_end" | "price">[] };
};

/**
 * Plano e vencimento que uma assinatura dá.
 * - ativa ou em teste: o plano do preço, até o fim do período atual;
 * - pagamento atrasado (past_due): até o início do período que não foi pago, mais a tolerância do painel;
 * - cancelada, não paga ou incompleta: Grátis.
 */
export function subscriptionState(sub: SubLike): { plan: PlanKey; planUntil: string | null } {
  const item = sub.items.data[0];
  const plan = planFromLookupKey(item?.price?.lookup_key);
  if (!plan || !item) return { plan: "free", planUntil: null };
  if (sub.status === "active" || sub.status === "trialing") return { plan, planUntil: isoDay(item.current_period_end) };
  if (sub.status === "past_due") return { plan, planUntil: isoDay(item.current_period_start) };
  return { plan: "free", planUntil: null };
}

const customerId = (sub: SubLike) => (typeof sub.customer === "string" ? sub.customer : sub.customer.id);

/** Grava na conta o que a assinatura dá. Devolve o id da conta atualizada, ou null se não achou. */
export async function syncSubscription(db: Db, sub: SubLike): Promise<string | null> {
  const byMeta = sub.metadata?.workspaceId;
  const [ws] = byMeta
    ? await db.select().from(workspaces).where(eq(workspaces.id, byMeta))
    : await db.select().from(workspaces).where(eq(workspaces.stripeCustomerId, customerId(sub)));
  if (!ws) return null;
  const terminal = !["active", "trialing", "past_due"].includes(sub.status);
  // Evento atrasado de uma assinatura antiga (já trocada por outra) não derruba a atual.
  if (terminal && ws.stripeSubscriptionId && ws.stripeSubscriptionId !== sub.id) return ws.id;
  const { plan, planUntil } = subscriptionState(sub);
  await db
    .update(workspaces)
    .set({ plan, planUntil, stripeSubscriptionId: sub.id, stripeStatus: sub.status, stripeCustomerId: customerId(sub) })
    .where(eq(workspaces.id, ws.id));
  return ws.id;
}

/** Eventos que mexem no plano. Os outros são aceitos e ignorados. */
export async function handleStripeEvent(
  db: Db,
  event: Pick<Stripe.Event, "type" | "data">,
  fetchSubscription: (id: string) => Promise<SubLike>,
): Promise<"synced" | "ignored" | "unknown_account"> {
  let subId: string | null = null;
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    subId = typeof s.subscription === "string" ? s.subscription : (s.subscription?.id ?? null);
  } else if (event.type.startsWith("customer.subscription.")) {
    subId = (event.data.object as Stripe.Subscription).id;
  }
  if (!subId) return "ignored";
  // Busca a assinatura de novo: os eventos podem chegar fora de ordem, a versão atual é a que vale.
  const sub = await fetchSubscription(subId);
  const workspaceId = await syncSubscription(db, sub);
  if (!workspaceId) return "unknown_account";
  // Cobrança recusada: avisa por e-mail uma vez por período (aviso repetido da Stripe não manda outro).
  const item = sub.items.data[0];
  if (sub.status === "past_due" && item) await notifyPaymentFailed(db, workspaceId, sub.id, item.current_period_start);
  return "synced";
}

async function ensureCustomer(db: Db, ws: Workspace, email: string): Promise<string> {
  if (ws.stripeCustomerId) return ws.stripeCustomerId;
  // A chave de idempotência faz dois pedidos simultâneos receberem o mesmo cliente da Stripe.
  const customer = await stripe().customers.create(
    { email, name: ws.name, metadata: { workspaceId: ws.id } },
    { idempotencyKey: `painel-cliente-${ws.id}` },
  );
  await db
    .update(workspaces)
    .set({ stripeCustomerId: customer.id })
    .where(and(eq(workspaces.id, ws.id), isNull(workspaces.stripeCustomerId)));
  const [fresh] = await db.select({ id: workspaces.stripeCustomerId }).from(workspaces).where(eq(workspaces.id, ws.id));
  return fresh?.id ?? customer.id;
}

/** Estados de assinatura que já cobram ou vão cobrar: com um deles, não se abre outro pagamento. */
const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "incomplete", "unpaid"]);

/** Janela da chave de idempotência do checkout: pedidos iguais nesse intervalo recebem o mesmo pagamento. */
const CHECKOUT_WINDOW_MS = 10 * 60_000;

/**
 * Página de pagamento da Stripe para assinar um plano. Nunca deixa a conta com dois pagamentos abertos
 * nem com duas assinaturas: reaproveita o checkout aberto do mesmo plano, expira os de outro plano e,
 * se já houver assinatura na Stripe (mesmo que o aviso ainda não tenha chegado), manda para o portal.
 */
export async function createCheckout(db: Db, input: { workspaceId: string; userId: string; plan: PaidPlan; baseUrl: string }): Promise<string> {
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, input.workspaceId));
  const [user] = await db.select().from(users).where(eq(users.id, input.userId));
  const customer = await ensureCustomer(db, ws, user.email);

  const subs = await stripe().subscriptions.list({ customer, status: "all", limit: 10 });
  if (subs.data.some((s) => LIVE_STATUSES.has(s.status))) {
    const portal = await stripe().billingPortal.sessions.create({ customer, return_url: `${input.baseUrl}/conta#plano` });
    return portal.url;
  }

  const prices = await stripe().prices.list({ lookup_keys: [PRICE_LOOKUP[input.plan]], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price) throw new Error(`Preço do plano ${PLANS[input.plan].name} não encontrado na Stripe. Rode "npm run stripe:setup".`);
  // Um pagamento aberto por vez: reaproveita o do mesmo plano e expira os outros.
  const open = await stripe().checkout.sessions.list({ customer, status: "open", limit: 10 });
  let reuse: string | null = null;
  for (const s of open.data) {
    const items = await stripe().checkout.sessions.listLineItems(s.id, { limit: 1 });
    if (!reuse && s.url && items.data[0]?.price?.id === price.id) reuse = s.url;
    else await stripe().checkout.sessions.expire(s.id);
  }
  if (reuse) return reuse;

  const window = Math.floor(Date.now() / CHECKOUT_WINDOW_MS);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: ws.id,
    line_items: [{ price: price.id, quantity: 1 }],
    subscription_data: { metadata: { workspaceId: ws.id } },
    allow_promotion_codes: true,
    locale: "pt-BR",
    success_url: `${input.baseUrl}/conta?assinatura=ok#plano`,
    cancel_url: `${input.baseUrl}/conta#plano`,
  }, { idempotencyKey: `painel-checkout-${ws.id}-${price.id}-${window}` });
  if (!session.url) throw new Error("A Stripe não devolveu o endereço do pagamento.");
  return session.url;
}

/** Portal da Stripe onde o assinante troca de plano, atualiza o cartão, vê faturas e cancela. */
export async function createPortal(db: Db, input: { workspaceId: string; baseUrl: string }): Promise<string | null> {
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, input.workspaceId));
  if (!ws?.stripeCustomerId) return null;
  const session = await stripe().billingPortal.sessions.create({ customer: ws.stripeCustomerId, return_url: `${input.baseUrl}/conta#plano` });
  return session.url;
}
