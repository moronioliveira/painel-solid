import { beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db";
import { clients, dailyMetrics, workspaces } from "@/db/schema";
import { buildCycleReport, dataRange, listCycles, parseCycleNumber } from "@/lib/cycles";
import { generateIngestKey, generateReportToken } from "@/lib/keys";
import { defaultReportMonth } from "@/lib/report";

describe("ciclos de 30 dias", () => {
  it("começam no primeiro dia com dados e atravessam mês e ano", () => {
    expect(listCycles("2026-11-25", "2027-01-05", "2027-01-06")).toEqual([
      { number: 1, from: "2026-11-25", to: "2026-12-24" },
      { number: 2, from: "2026-12-25", to: "2027-01-23" },
    ]);
  });
  it("o ciclo novo só aparece quando tem um dia fechado com dados", () => {
    expect(listCycles("2026-11-25", "2026-12-25", "2026-12-25")).toHaveLength(1);
    expect(listCycles("2026-11-25", "2026-12-25", "2026-12-26")).toHaveLength(2);
  });
  it("campanha parada não cria ciclos vazios depois do último dado", () => {
    expect(listCycles("2026-09-01", "2026-09-10", "2026-12-01")).toHaveLength(1);
  });
  it("primeiro dado hoje: nenhum ciclo ainda", () => {
    expect(listCycles("2026-12-01", "2026-12-01", "2026-12-01")).toEqual([]);
  });
  it("número do ciclo na URL", () => {
    expect(parseCycleNumber("1")).toBe(1);
    expect(parseCycleNumber("12")).toBe(12);
    for (const bad of ["0", "abc", "1.5", "-1", "01", "", "99999"]) expect(parseCycleNumber(bad)).toBeNull();
  });
});

describe("relatório do ciclo", () => {
  let db: Db;
  let wsId: string;

  async function newClient(name: string, days: [date: string, cost: number, conversions: number, impressions?: number][]) {
    const k = generateIngestKey();
    const [c] = await db
      .insert(clients)
      .values({ workspaceId: wsId, name, ingestKeyHash: k.hash, ingestKeyHint: k.hint, reportToken: generateReportToken() })
      .returning();
    if (days.length) {
      await db.insert(dailyMetrics).values(
        days.map(([date, cost, conversions, impressions = 100]) => ({
          workspaceId: wsId, clientId: c.id, date, campaignId: "1", campaignName: "FGTS",
          impressions, clicks: impressions ? 10 : 0, cost, conversions,
        })),
      );
    }
    return c;
  }

  beforeAll(async () => {
    db = await createPgliteDb("memory");
    const [ws] = await db.insert(workspaces).values({ name: "Teste" }).returning();
    wsId = ws.id;
  });

  it("o início ignora linhas zeradas e não mistura clientes", async () => {
    const a = await newClient("A", [["2026-10-01", 0, 0, 0], ["2026-11-25", 58.3, 2], ["2026-11-30", 52.59, 1], ["2026-12-01", 0, 0, 0]]);
    await newClient("B", [["2026-08-01", 5, 0]]);
    expect(await dataRange(db, a.id)).toEqual({ first: "2026-11-25", last: "2026-11-30" });
  });

  it("cliente sem dados não tem período", async () => {
    const c = await newClient("Vazio", []);
    expect(await dataRange(db, c.id)).toBeNull();
  });

  it("1º ciclo em andamento vai até ontem e não compara com nada", async () => {
    // O dado de antes do ciclo não pode virar comparação.
    const c = await newClient("C", [["2026-11-20", 99, 9], ["2026-11-25", 58.3, 2], ["2026-11-30", 52.59, 1], ["2026-12-01", 40, 4]]);
    const r = await buildCycleReport(db, c, { number: 1, from: "2026-11-25", to: "2026-12-24" }, "2026-12-01");
    expect(r).toMatchObject({ from: "2026-11-25", to: "2026-11-30", partial: true });
    expect(r!.totals.conversions).toBe(3);
    expect(r!.totals.cost).toBeCloseTo(110.89);
    expect(r!.daily).toHaveLength(6);
    expect(r!.prevTotals).toMatchObject({ cost: 0, conversions: 0 });
    expect(r!.campaigns.map((x) => x.campaignName)).toEqual(["FGTS"]);
  });

  it("2º ciclo em andamento compara com os mesmos dias do 1º", async () => {
    const c = await newClient("D", [["2026-11-25", 10, 1], ["2026-11-27", 20, 2], ["2026-11-28", 500, 50], ["2026-12-25", 30, 3]]);
    const r = await buildCycleReport(db, c, { number: 2, from: "2026-12-25", to: "2027-01-23" }, "2026-12-28");
    expect(r).toMatchObject({ from: "2026-12-25", to: "2026-12-27", partial: true });
    expect(r!.prevTotals).toMatchObject({ cost: 30, conversions: 3 });
  });

  it("ciclo fechado compara com o anterior inteiro", async () => {
    const c = await newClient("E", [["2026-11-25", 10, 1], ["2026-12-24", 20, 2], ["2026-12-25", 30, 3]]);
    const r = await buildCycleReport(db, c, { number: 2, from: "2026-12-25", to: "2027-01-23" }, "2027-01-24");
    expect(r).toMatchObject({ to: "2027-01-23", partial: false });
    expect(r!.prevTotals).toMatchObject({ cost: 30, conversions: 3 });
  });

  it("ciclo sem nenhum dia fechado não tem relatório", async () => {
    const c = await newClient("F", [["2026-12-01", 10, 1]]);
    expect(await buildCycleReport(db, c, { number: 1, from: "2026-12-01", to: "2026-12-30" }, "2026-12-01")).toBeNull();
  });
});

describe("link curto do relatório mensal", () => {
  it("no dia 1, antes dos dados do mês novo, abre o mês que acabou de fechar", () => {
    expect(defaultReportMonth(["2026-11", "2026-10", "2026-09"], "2026-12-01")).toBe("2026-11");
  });
  it("com dados do mês atual, abre o último fechado", () => {
    expect(defaultReportMonth(["2026-12", "2026-11"], "2026-12-05")).toBe("2026-11");
  });
  it("só com o mês atual, abre o atual", () => {
    expect(defaultReportMonth(["2026-12"], "2026-12-05")).toBe("2026-12");
  });
});
