import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db";
import { clients, workspaces } from "@/db/schema";
import { signUp } from "@/lib/auth/login";
import { generateIngestKey, generateReportToken } from "@/lib/keys";
import { canAddClient, checkoutUrl, effectivePlan, historyStart, PLANS, planBadge, TRIAL_DAYS } from "@/lib/plans";
import { brandFor } from "@/lib/brand";

const now = new Date("2026-12-07T15:00:00Z");
const today = "2026-12-07";
const ws = (o: Partial<{ plan: string; planUntil: string | null; trialEndsAt: Date | null }>) => ({ plan: "free", planUntil: null, trialEndsAt: null, ...o });

describe("plano que vale agora", () => {
  it("plano pago sem vencimento", () => {
    expect(effectivePlan(ws({ plan: "studio" }), now, today)).toMatchObject({ key: "studio", source: "paid", lapsed: false });
  });
  it("plano pago vale até 3 dias depois do vencimento", () => {
    expect(effectivePlan(ws({ plan: "pro", planUntil: "2026-12-04" }), now, today)).toMatchObject({ key: "pro", source: "paid" });
    expect(effectivePlan(ws({ plan: "pro", planUntil: "2026-12-03" }), now, today)).toMatchObject({ key: "free", source: "free", lapsed: true });
  });
  it("teste do Pro conta os dias que faltam", () => {
    const p = effectivePlan(ws({ trialEndsAt: new Date("2026-12-20T15:00:00Z") }), now, today);
    expect(p).toMatchObject({ key: "pro", source: "trial", trialDaysLeft: 13 });
    expect(planBadge(p)).toBe("Teste do Pro · 13 dias");
  });
  it("teste acabado cai no grátis", () => {
    expect(effectivePlan(ws({ trialEndsAt: new Date("2026-12-07T14:59:00Z") }), now, today)).toMatchObject({ key: "free", source: "free", lapsed: false });
  });
  it("plano desconhecido no banco vira grátis", () => {
    expect(effectivePlan(ws({ plan: "ouro" }), now, today).key).toBe("free");
  });
  it("histórico do grátis vai até 90 dias atrás; pagos veem tudo", () => {
    expect(historyStart(PLANS.free, today)).toBe("2026-09-08");
    expect(historyStart(PLANS.pro, today)).toBeNull();
  });
  it("só aceita link de assinatura https", () => {
    process.env.CHECKOUT_URL_PRO = "http://pagamento.exemplo/pro";
    expect(checkoutUrl("pro")).toBeNull();
    process.env.CHECKOUT_URL_PRO = "https://pagamento.exemplo/pro";
    expect(checkoutUrl("pro")).toBe("https://pagamento.exemplo/pro");
    expect(checkoutUrl("free")).toBeNull();
  });
  afterEach(() => {
    delete process.env.CHECKOUT_URL_PRO;
  });
});

describe("marca do relatório", () => {
  const base = { name: "Agência Exemplo", brandName: "Marca Própria", brandColor: "#123abc", brandLogo: "data:image/png;base64,AAAA" };
  it("plano pago usa a marca própria e não mostra o Painel Solid", () => {
    expect(brandFor(base, PLANS.pro)).toEqual({ name: "Marca Própria", logo: "data:image/png;base64,AAAA", color: "#123abc", poweredBy: false });
  });
  it("grátis usa o nome da conta, sem logo nem cor, e mostra o Painel Solid", () => {
    expect(brandFor(base, PLANS.free)).toEqual({ name: "Agência Exemplo", logo: null, color: null, poweredBy: true });
  });
  it("ignora logo e cor inválidos", () => {
    expect(brandFor({ ...base, brandColor: "red; background:url(x)", brandLogo: "javascript:alert(1)" }, PLANS.pro)).toMatchObject({ logo: null, color: null });
  });
});

describe("limites e cadastro", () => {
  let db: Db;
  beforeAll(async () => {
    db = await createPgliteDb("memory");
  });

  it("cadastro novo ganha 14 dias de Pro", async () => {
    const r = await signUp(db, { name: "Ana", email: "ana@exemplo.com", password: "senha-bem-longa", workspaceName: "Ana Ads", termsVersion: "teste" }, "1.1.1.1", now);
    expect(r.ok).toBe(true);
    const [w] = await db.select().from(workspaces);
    expect(w.plan).toBe("free");
    expect(w.trialEndsAt?.getTime()).toBe(now.getTime() + TRIAL_DAYS * 86_400_000);
  });

  it("conta os clientes ativos do próprio workspace", async () => {
    const [a] = await db.insert(workspaces).values({ name: "A" }).returning();
    const [b] = await db.insert(workspaces).values({ name: "B" }).returning();
    const add = (workspaceId: string, active = true) => {
      const k = generateIngestKey();
      return db.insert(clients).values({ workspaceId, name: "C", active, ingestKeyHash: k.hash, ingestKeyHint: k.hint, reportToken: generateReportToken() });
    };
    expect(await canAddClient(db, a.id, PLANS.free)).toBe(true);
    await add(a.id, false); // arquivado não conta
    await add(b.id); // outro workspace não conta
    expect(await canAddClient(db, a.id, PLANS.free)).toBe(true);
    await add(a.id);
    expect(await canAddClient(db, a.id, PLANS.free)).toBe(false);
    expect(await canAddClient(db, a.id, PLANS.pro)).toBe(true);
  });
});
