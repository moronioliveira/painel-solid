import { describe, expect, it } from "vitest";
import { ZERO } from "@/lib/metrics";
import { cycleCopy, monthCopy } from "@/lib/report-copy";
import { comparison, weeklyTotals } from "@/lib/report-view";

describe("textos do relatório mensal", () => {
  it("mês fechado", () => {
    expect(monthCopy({ from: "2026-11-01", to: "2026-11-30", partial: false })).toEqual({
      eyebrow: "Relatório de anúncios no Google, novembro de 2026",
      headline: "em novembro",
      note: null,
      compareWith: "em outubro",
      detailTitle: "Como foi o mês",
      budgetScope: "o mês",
      bucketDays: 7,
    });
  });
  it("mês em andamento", () => {
    expect(monthCopy({ from: "2026-12-01", to: "2026-12-10", partial: true })).toMatchObject({
      headline: "de 01/12 a 10/12",
      note: "Mês em andamento: números de 01/12/2026 a 10/12/2026.",
      compareWith: "nos mesmos dias de novembro",
    });
  });
});

describe("textos do relatório de 30 dias", () => {
  const first = { number: 1, from: "2026-11-25", to: "2026-12-24" };
  const second = { number: 2, from: "2026-12-25", to: "2027-01-23" };

  it("1º ciclo no começo mostra um bloco por dia e diz quanto falta", () => {
    expect(cycleCopy(first, { from: "2026-11-25", to: "2026-11-30", partial: true })).toMatchObject({
      eyebrow: "Relatório de anúncios no Google, 1º ciclo de 30 dias",
      headline: "de 25/11 a 30/11",
      note: "Ciclo em andamento: números de 25/11/2026 a 30/11/2026 (6 de 30 dias). O ciclo vai até 24/12/2026.",
      detailTitle: "Como foi o período",
      budgetScope: "o ciclo",
      bucketDays: 1,
    });
  });
  it("ciclo fechado", () => {
    expect(cycleCopy(second, { from: "2026-12-25", to: "2027-01-23", partial: false })).toMatchObject({
      note: "Ciclo completo: de 25/12/2026 a 23/01/2027.",
      compareWith: "no 1º ciclo",
      bucketDays: 7,
    });
  });
  it("ciclo em andamento compara os mesmos dias; acima de 10 dias volta às semanas", () => {
    expect(cycleCopy(second, { from: "2026-12-25", to: "2027-01-04", partial: true })).toMatchObject({
      compareWith: "nos mesmos dias do 1º ciclo",
      bucketDays: 7,
    });
  });
});

describe("comparação com a preposição certa", () => {
  const t = { ...ZERO, conversions: 5, cost: 100 };
  it("usa a expressão como veio", () => {
    expect(comparison(t, { ...ZERO, cost: 80 }, "no 1º ciclo")?.text).toBe("No 1º ciclo nenhum contato tinha vindo pelos anúncios.");
    expect(comparison(t, t, "nos mesmos dias de outubro")?.text).toBe("A mesma quantidade de contatos que nos mesmos dias de outubro, pelo mesmo custo.");
  });
});

describe("blocos do gráfico", () => {
  const day = (date: string, conversions: number) => ({ ...ZERO, date, conversions });
  it("um bloco por dia", () => {
    const w = weeklyTotals([day("2026-11-30", 1), day("2026-12-01", 2)], "2026-11-30", "2026-12-01", 1);
    expect(w.map((x) => [x.label, x.conversions])).toEqual([["30/11", 1], ["01/12", 2]]);
  });
  it("bloco que sobra com um dia só não repete o número", () => {
    expect(weeklyTotals([], "2026-11-16", "2026-11-30").map((x) => x.label)).toEqual(["16 a 22", "23 a 29", "30"]);
  });
  it("semana que atravessa o mês mostra as duas datas completas", () => {
    expect(weeklyTotals([], "2026-11-25", "2026-12-08").map((x) => x.label)).toEqual(["25/11 a 01/12", "2 a 8"]);
  });
});
