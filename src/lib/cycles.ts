/** Relatório por ciclo de 30 dias, contado do primeiro dia com dados do cliente. */
import { and, eq, gt, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { dailyMetrics, type Client } from "@/db/schema";
import { addDays, diffDays, minDate } from "./dates";
import { campaignTotals, dailyTotals, sumTotals } from "./metrics";
import type { PeriodReport } from "./report";

export const CYCLE_DAYS = 30;

export type Cycle = { number: number; from: string; to: string };

/**
 * Ciclos que já têm pelo menos um dia fechado, do 1º em diante. Para no ciclo do último dado,
 * para uma campanha parada não gerar ciclos vazios.
 */
export function listCycles(first: string, last: string, today: string): Cycle[] {
  const end = minDate(last, addDays(today, -1));
  if (first > end) return [];
  const count = Math.floor(diffDays(end, first) / CYCLE_DAYS) + 1;
  return Array.from({ length: count }, (_, i) => {
    const from = addDays(first, i * CYCLE_DAYS);
    return { number: i + 1, from, to: addDays(from, CYCLE_DAYS - 1) };
  });
}

/** Número do ciclo vindo da URL. */
export const parseCycleNumber = (s: string): number | null => (/^[1-9]\d{0,3}$/.test(s) ? Number(s) : null);

/** Primeiro e último dia em que houve anúncio. Linhas zeradas (comuns em CSV) não contam. */
export async function dataRange(db: Db, clientId: string): Promise<{ first: string; last: string } | null> {
  const [row] = await db
    .select({
      first: sql<string | null>`to_char(min(${dailyMetrics.date}), 'YYYY-MM-DD')`,
      last: sql<string | null>`to_char(max(${dailyMetrics.date}), 'YYYY-MM-DD')`,
    })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.clientId, clientId), or(gt(dailyMetrics.impressions, 0), gt(dailyMetrics.cost, 0))));
  return row?.first && row.last ? { first: row.first, last: row.last } : null;
}

/**
 * Números de um ciclo. Em andamento, vai até ontem e compara com a mesma quantidade de dias
 * do ciclo anterior. Devolve null quando o ciclo ainda não tem um dia fechado.
 */
export async function buildCycleReport(
  db: Db,
  client: Pick<Client, "id">,
  cycle: Cycle,
  today: string,
): Promise<PeriodReport | null> {
  const yesterday = addDays(today, -1);
  if (cycle.from > yesterday) return null;
  const partial = yesterday < cycle.to;
  const to = minDate(yesterday, cycle.to);

  const prevFrom = addDays(cycle.from, -CYCLE_DAYS);
  const prevTo = addDays(prevFrom, diffDays(to, cycle.from));

  const [daily, campaigns, prevDaily] = await Promise.all([
    dailyTotals(db, client.id, cycle.from, to),
    campaignTotals(db, client.id, cycle.from, to),
    // O 1º ciclo não tem anterior.
    cycle.number > 1 ? dailyTotals(db, client.id, prevFrom, prevTo) : Promise.resolve([]),
  ]);

  return { from: cycle.from, to, partial, totals: sumTotals(daily), prevTotals: sumTotals(prevDaily), daily, campaigns };
}
