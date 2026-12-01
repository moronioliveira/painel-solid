/** Cálculos e textos do relatório do cliente (a "carta do mês"). */
import { addDays, dayOfMonth, monthKey } from "./dates";
import { brl, brl0, change, cpl, dayMonth, pct } from "./format";
import type { DayTotals, Totals } from "./metrics";

export type Week = { label: string; from: string; to: string; conversions: number; cost: number; clicks: number };

/** Blocos de `size` dias (7 por padrão) a partir de `from`, até `to`. Blocos sem dados entram zerados. */
export function weeklyTotals(daily: DayTotals[], from: string, to: string, size = 7): Week[] {
  const weeks: Week[] = [];
  for (let start = from; start <= to; start = addDays(start, size)) {
    const end = addDays(start, size - 1) < to ? addDays(start, size - 1) : to;
    const days = daily.filter((d) => d.date >= start && d.date <= end);
    const label =
      size === 1
        ? dayMonth(start)
        : start === end
          ? `${dayOfMonth(start)}`
          : monthKey(start) === monthKey(end)
            ? `${dayOfMonth(start)} a ${dayOfMonth(end)}`
            : `${dayMonth(start)} a ${dayMonth(end)}`;
    weeks.push({
      label,
      from: start,
      to: end,
      conversions: days.reduce((a, d) => a + d.conversions, 0),
      cost: Math.round(days.reduce((a, d) => a + d.cost, 0) * 100) / 100,
      clicks: days.reduce((a, d) => a + d.clicks, 0),
    });
  }
  return weeks;
}

/**
 * Comparação com o período anterior em uma frase. Null quando não há com o que comparar.
 * `when` já vem com a preposição: "em outubro", "no 1º ciclo".
 */
export function comparison(t: Pick<Totals, "conversions" | "cost">, p: Pick<Totals, "conversions" | "cost">, when: string) {
  if (p.cost === 0 && p.conversions === 0) return null;
  if (p.conversions === 0) {
    const start = when.charAt(0).toUpperCase() + when.slice(1);
    return t.conversions > 0 ? { text: `${start} nenhum contato tinha vindo pelos anúncios.`, better: true } : null;
  }
  const count = change(t.conversions, p.conversions) ?? 0;
  const nowCost = cpl(t.cost, t.conversions);
  const prevCost = cpl(p.cost, p.conversions);
  const cost = nowCost !== null && prevCost !== null ? change(nowCost, prevCost) : null;
  const same = (x: number) => Math.abs(x) < 0.005;
  if (same(count) && cost !== null && same(cost)) {
    return { text: `A mesma quantidade de contatos que ${when}, pelo mesmo custo.`, better: true };
  }
  const countPart = same(count)
    ? `A mesma quantidade de contatos que ${when}`
    : `${pct(Math.abs(count), 0)} ${count > 0 ? "mais" : "menos"} contatos que ${when}`;
  let costPart = "";
  if (cost !== null) {
    costPart = same(cost) ? ", pelo mesmo custo" : `, e cada um saiu ${pct(Math.abs(cost), 0)} ${cost > 0 ? "mais caro" : "mais barato"}`;
  }
  const better = count > 0 || (same(count) && cost !== null && cost < 0);
  return { text: `${countPart}${costPart}.`, better };
}

/** Tira o prefixo de tipo de campanha ("Pesquisa | ", "Search - ") que só faz sentido para o gestor. */
export function cleanCampaignName(name: string): string {
  const cleaned = name.replace(/^\s*(pesquisa|search|rede de pesquisa|display|pmax|performance max)\s*[|\-–—:]\s*/i, "").trim();
  return cleaned || name;
}

/** Dinheiro para leigo: sem centavos a partir de R$ 10. */
export function moneyShort(n: number): string {
  return Math.abs(n) >= 10 ? brl0(n) : brl(n);
}
