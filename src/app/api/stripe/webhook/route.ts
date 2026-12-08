import { getDb } from "@/db";
import { handleStripeEvent, stripe, stripeEnabled } from "@/lib/billing";

/**
 * Avisos da Stripe sobre assinaturas. Cadastre este endereço no painel da Stripe com os eventos
 * checkout.session.completed e customer.subscription.created, .updated e .deleted.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripeEnabled() || !secret) return Response.json({ error: "Cobrança não configurada." }, { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Assinatura ausente." }, { status: 400 });

  // A assinatura é conferida sobre o corpo exato que chegou.
  const body = await req.text();
  let event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, secret);
  } catch {
    return Response.json({ error: "Assinatura inválida." }, { status: 400 });
  }

  const db = await getDb();
  const result = await handleStripeEvent(db, event, (id) => stripe().subscriptions.retrieve(id));
  if (result === "unknown_account") console.error("Stripe: assinatura sem conta correspondente", event.type);
  return Response.json({ received: true, result });
}
