/**
 * Planos de assinatura e o que cada um libera. Fonte única: a página de venda, a tela da conta
 * e as travas do painel leem daqui. Mudou preço ou limite? Mude só aqui (e nos testes).
 */
import { and, count, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { clients, workspaces, type Workspace } from "@/db/schema";
import { addDays } from "./dates";

export type PlanKey = "free" | "pro" | "studio";

export type PlanFeatures = {
  /** Clientes ativos ao mesmo tempo (arquivados não contam). */
  maxClients: number;
  /** Quantos dias para trás o painel e os relatórios mostram. null = tudo. */
  historyDays: number | null;
  /** Relatório por ciclo de 30 dias. */
  cycleReport: boolean;
  /** Vencimento e bloqueio do link do relatório quando o cliente não paga. */
  accessControl: boolean;
  /** Termos de pesquisa, palavras-chave e ações de conversão. */
  searchInsights: boolean;
  /** Logo, nome e cor próprios no relatório, sem a marca do Painel Solid. */
  ownBrand: boolean;
};

export type Plan = {
  key: PlanKey;
  name: string;
  /** Preço mensal em reais. */
  price: number;
  tagline: string;
  features: PlanFeatures;
  /** Itens da tabela de preços, na ordem em que aparecem. Só recursos que existem no painel. */
  highlights: string[];
};

export const TRIAL_DAYS = 14;
/** Dias depois do vencimento do plano em que ele ainda vale (o pagamento pode compensar com atraso). */
export const PLAN_GRACE_DAYS = 3;

export const PLANS: Record<PlanKey, Plan> = {
  free: {
    key: "free",
    name: "Grátis",
    price: 0,
    tagline: "Para conhecer com o seu primeiro cliente.",
    features: { maxClients: 1, historyDays: 90, cycleReport: false, accessControl: false, searchInsights: false, ownBrand: false },
    highlights: [
      "1 cliente ativo",
      "Relatório mensal com link e PDF",
      "Alertas no painel",
      "Últimos 90 dias de dados",
      "Relatório com a marca do Painel Solid",
    ],
  },
  pro: {
    key: "pro",
    name: "Pro",
    price: 59,
    tagline: "Para o freelancer que vive de gestão de anúncios.",
    features: { maxClients: 10, historyDays: null, cycleReport: true, accessControl: true, searchInsights: true, ownBrand: true },
    highlights: [
      "Até 10 clientes ativos",
      "Relatório com a sua logo, nome e cor",
      "Relatório de 30 dias, além do mensal",
      "Link do relatório pausado quando o cliente atrasa",
      "Termos de pesquisa, palavras-chave e medição",
      "Todo o histórico",
    ],
  },
  studio: {
    key: "studio",
    name: "Studio",
    price: 129,
    tagline: "Para quem já tem uma carteira grande.",
    features: { maxClients: 40, historyDays: null, cycleReport: true, accessControl: true, searchInsights: true, ownBrand: true },
    highlights: ["Até 40 clientes ativos", "Tudo do Pro"],
  },
};

export const PLAN_ORDER: PlanKey[] = ["free", "pro", "studio"];

export const isPlanKey = (s: unknown): s is PlanKey => s === "free" || s === "pro" || s === "studio";

export type EffectivePlan = Plan & {
  /** De onde vem o plano que vale agora. */
  source: "paid" | "trial" | "free";
  /** Dias que faltam do teste (só quando source = "trial"). */
  trialDaysLeft: number | null;
  /** Último dia pago, quando há vencimento. */
  paidUntil: string | null;
  /** O plano pago venceu (passou da tolerância) e a conta caiu para o grátis. */
  lapsed: boolean;
};

/** Plano que vale agora: o pago dentro do prazo; senão o teste do Pro; senão o grátis. */
export function effectivePlan(
  ws: Pick<Workspace, "plan" | "planUntil" | "trialEndsAt">,
  now: Date,
  today: string,
): EffectivePlan {
  const paid = isPlanKey(ws.plan) && ws.plan !== "free" ? ws.plan : null;
  const paidValid = paid !== null && (ws.planUntil === null || addDays(ws.planUntil, PLAN_GRACE_DAYS) >= today);
  if (paidValid) return { ...PLANS[paid], source: "paid", trialDaysLeft: null, paidUntil: ws.planUntil, lapsed: false };
  const lapsed = paid !== null;
  if (ws.trialEndsAt && ws.trialEndsAt.getTime() > now.getTime()) {
    const trialDaysLeft = Math.ceil((ws.trialEndsAt.getTime() - now.getTime()) / 86_400_000);
    return { ...PLANS.pro, source: "trial", trialDaysLeft, paidUntil: null, lapsed };
  }
  return { ...PLANS.free, source: "free", trialDaysLeft: null, paidUntil: null, lapsed };
}

/** Primeiro dia que o plano deixa ver; null quando não há limite. */
export function historyStart(plan: Pick<Plan, "features">, today: string): string | null {
  return plan.features.historyDays === null ? null : addDays(today, -plan.features.historyDays);
}

/** Plano que vale agora para um workspace. */
export async function loadPlan(db: Db, workspaceId: string, now: Date, today: string): Promise<EffectivePlan> {
  const [ws] = await db
    .select({ plan: workspaces.plan, planUntil: workspaces.planUntil, trialEndsAt: workspaces.trialEndsAt })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId));
  return effectivePlan(ws ?? { plan: "free", planUntil: null, trialEndsAt: null }, now, today);
}

export async function activeClientCount(db: Db, workspaceId: string): Promise<number> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(clients)
    .where(and(eq(clients.workspaceId, workspaceId), eq(clients.active, true)));
  return Number(n);
}

/** Cabe mais um cliente ativo no plano? */
export async function canAddClient(db: Db, workspaceId: string, plan: Pick<Plan, "features">): Promise<boolean> {
  return (await activeClientCount(db, workspaceId)) < plan.features.maxClients;
}

/** Link de assinatura de um plano (variáveis CHECKOUT_URL_PRO e CHECKOUT_URL_STUDIO). Só aceita https. */
export function checkoutUrl(plan: PlanKey): string | null {
  if (plan === "free") return null;
  return httpsOrNull(process.env[`CHECKOUT_URL_${plan.toUpperCase()}`]);
}

/** Contato de vendas (variável SALES_CONTACT_URL, por exemplo um link do WhatsApp). */
export const salesContactUrl = () => httpsOrNull(process.env.SALES_CONTACT_URL);

function httpsOrNull(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Texto curto do plano para o cabeçalho e a tela da conta. */
export function planBadge(p: EffectivePlan): string {
  if (p.source === "trial") return `Teste do Pro · ${p.trialDaysLeft} ${p.trialDaysLeft === 1 ? "dia" : "dias"}`;
  return p.name;
}

/** Cadastro sem código de convite? Liga com SIGNUP_OPEN=true. */
export const signupOpen = () => process.env.SIGNUP_OPEN?.trim().toLowerCase() === "true";
