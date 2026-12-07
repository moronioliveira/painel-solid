import { and, eq, gte, lte } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportBlocked } from "@/components/ReportBlocked";
import { ReportView } from "@/components/ReportView";
import { getDb } from "@/db";
import { dailyMetrics, searchTerms, workspaces } from "@/db/schema";
import { reportIsOpen } from "@/lib/access";
import { searchTermSummary, topTerms, weightedReach } from "@/lib/ads-extras";
import { getClientByReportToken } from "@/lib/clients";
import { buildCycleReport, dataRange, listCycles, parseCycleNumber, type Cycle } from "@/lib/cycles";
import { todayInTz } from "@/lib/dates";
import { dayMonth } from "@/lib/format";
import { cycleCopy } from "@/lib/report-copy";
import { brandFor } from "@/lib/brand";
import { effectivePlan } from "@/lib/plans";

export const metadata: Metadata = { title: "Relatório de anúncios", robots: { index: false, follow: false } };

export default async function CycleReportPage(props: PageProps<"/r/[token]/ciclo/[n]">) {
  const { token, n } = await props.params;
  const number = parseCycleNumber(n);
  if (number === null) notFound();
  const db = await getDb();
  const client = await getClientByReportToken(db, token);
  if (!client) notFound();
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, client.workspaceId));
  const today = todayInTz(ws.timezone);
  if (!reportIsOpen(client, today)) return <ReportBlocked />;
  // Relatório de 30 dias é dos planos pagos.
  const plan = effectivePlan(ws, new Date(), today);
  if (!plan.features.cycleReport) return <ReportBlocked />;

  const range = await dataRange(db, client.id);
  const cycles = range ? listCycles(range.first, range.last, today) : [];
  const cycle = cycles[number - 1];
  if (!cycle) notFound();
  const report = await buildCycleReport(db, client, cycle, today);
  if (!report) notFound();

  const [reachRows, termRows] = await Promise.all([
    db
      .select({ impressions: dailyMetrics.impressions, impressionShare: dailyMetrics.impressionShare, lostBudgetShare: dailyMetrics.lostBudgetShare, lostRankShare: dailyMetrics.lostRankShare })
      .from(dailyMetrics)
      .where(and(eq(dailyMetrics.clientId, client.id), gte(dailyMetrics.date, report.from), lte(dailyMetrics.date, report.to))),
    db
      .select({ term: searchTerms.term, impressions: searchTerms.impressions, clicks: searchTerms.clicks, cost: searchTerms.cost, conversions: searchTerms.conversions })
      .from(searchTerms)
      .where(and(eq(searchTerms.clientId, client.id), gte(searchTerms.date, report.from), lte(searchTerms.date, report.to))),
  ]);

  const link = (c: Cycle | undefined, name: string) =>
    c && { label: `${name} (${dayMonth(c.from)} a ${dayMonth(c.to)})`, href: `/r/${token}/ciclo/${c.number}` };

  return (
    <ReportView
      clientName={client.name}
      copy={cycleCopy(cycle, report)}
      report={report}
      budget={client.monthlyBudget}
      // Contatos recebidos, contratos e receita são lançados por mês, então não entram no ciclo.
      result={null}
      reach={weightedReach(reachRows)}
      topTerms={plan.features.searchInsights ? topTerms(searchTermSummary(termRows)) : []}
      brand={brandFor(ws, plan)}
      today={today}
      older={link(cycles[number - 2], "Ciclo anterior")}
      newer={link(cycles[number], "Ciclo seguinte")}
    />
  );
}
