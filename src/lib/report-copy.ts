/** Textos do relatório do cliente que mudam conforme o período: mês do calendário ou ciclo de 30 dias. */
import { CYCLE_DAYS, type Cycle } from "./cycles";
import { addMonths, diffDays, monthKey } from "./dates";
import { dayMonth, fullDate, monthLabel, monthName } from "./format";
import type { PeriodReport } from "./report";

export type ReportCopy = {
  /** Linha acima do nome do cliente. */
  eyebrow: string;
  /** Completa a frase "N contatos pelos seus anúncios no Google ...". */
  headline: string;
  /** Aviso abaixo do nome; null quando não há o que avisar. */
  note: string | null;
  /** Período comparado, já com a preposição: "em outubro", "no 1º ciclo". */
  compareWith: string;
  detailTitle: string;
  budgetScope: string;
  /** Dias por coluna no gráfico de contatos. */
  bucketDays: 1 | 7;
};

type Span = Pick<PeriodReport, "from" | "to" | "partial">;

/** Até quantos dias o gráfico mostra uma coluna por dia (semanas dariam uma ou duas colunas só). */
const DAILY_CHART_MAX_DAYS = 10;

export function monthCopy({ from, to, partial }: Span): ReportCopy {
  const month = monthKey(from);
  const prev = monthName(addMonths(month, -1));
  return {
    eyebrow: `Relatório de anúncios no Google, ${monthLabel(month)}`,
    headline: partial ? `de ${dayMonth(from)} a ${dayMonth(to)}` : `em ${monthName(month)}`,
    note: partial ? `Mês em andamento: números de ${fullDate(from)} a ${fullDate(to)}.` : null,
    compareWith: partial ? `nos mesmos dias de ${prev}` : `em ${prev}`,
    detailTitle: "Como foi o mês",
    budgetScope: "o mês",
    bucketDays: 7,
  };
}

export function cycleCopy(cycle: Cycle, { from, to, partial }: Span): ReportCopy {
  const days = diffDays(to, from) + 1;
  const prev = `${cycle.number - 1}º ciclo`;
  return {
    eyebrow: `Relatório de anúncios no Google, ${cycle.number}º ciclo de ${CYCLE_DAYS} dias`,
    headline: `de ${dayMonth(from)} a ${dayMonth(to)}`,
    note: partial
      ? `Ciclo em andamento: números de ${fullDate(from)} a ${fullDate(to)} (${days} de ${CYCLE_DAYS} dias). O ciclo vai até ${fullDate(cycle.to)}.`
      : `Ciclo completo: de ${fullDate(from)} a ${fullDate(to)}.`,
    compareWith: partial ? `nos mesmos dias do ${prev}` : `no ${prev}`,
    detailTitle: "Como foi o período",
    budgetScope: "o ciclo",
    bucketDays: days <= DAILY_CHART_MAX_DAYS ? 1 : 7,
  };
}
