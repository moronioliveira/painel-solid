/**
 * Cria na Stripe os produtos e preços mensais dos planos pagos (só os que ainda não existem).
 * Rode uma vez com a chave de teste e outra com a chave real:
 *   npm run stripe:setup
 * Os preços são achados pela lookup key, então não há id para copiar para as variáveis.
 */
import Stripe from "stripe";
import { PRICE_LOOKUP, type PaidPlan } from "@/lib/billing";
import { PLANS } from "@/lib/plans";

async function main() {
  // Lê o .env.local do projeto, se existir (as variáveis do terminal têm prioridade).
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // sem .env.local: usa só as variáveis do terminal
  }
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("Defina STRIPE_SECRET_KEY (no .env.local ou no terminal) antes de rodar.");
  const stripe = new Stripe(key);
  const mode = key.startsWith("sk_live_") ? "REAL" : "teste";
  for (const plan of ["pro", "studio"] as PaidPlan[]) {
    const lookup = PRICE_LOOKUP[plan];
    const existing = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
    if (existing.data[0]) {
      console.log(`[${mode}] ${PLANS[plan].name}: preço já existe (${lookup}).`);
      continue;
    }
    const product = await stripe.products.create({ name: `Painel Solid ${PLANS[plan].name}`, description: PLANS[plan].tagline });
    await stripe.prices.create({
      product: product.id,
      currency: "brl",
      unit_amount: PLANS[plan].price * 100,
      recurring: { interval: "month" },
      lookup_key: lookup,
      nickname: `${PLANS[plan].name} mensal`,
    });
    console.log(`[${mode}] ${PLANS[plan].name}: produto e preço de R$ ${PLANS[plan].price}/mês criados (${lookup}).`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
