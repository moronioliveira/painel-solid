import { and, eq, gte, lte } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportBlocked } from "@/components/ReportBlocked";
import { ReportView } from "@/components/ReportView";
import { getDb } from "@/db";
import { dailyMetrics, searchTerms, workspaces } from "@/db/schema";
import { searchTermSummary, topTerms, weightedReach } from "@/lib/ads-extras";
import { reportIsOpen } from "@/lib/access";
import { getClientByReportToken } from "@/lib/clients";
import { isMonthKey, monthEnd, todayInTz } from "@/lib/dates";
import { monthName } from "@/lib/format";
import { brandFor } from "@/lib/brand";
import { effectivePlan, historyStart } from "@/lib/plans";
import { monthsWithData } from "@/lib/metrics";
import { buildMonthlyReport } from "@/lib/report";
import { monthCopy } from "@/lib/report-copy";
import { listResults } from "@/lib/results";

export const metadata: Metadata = { title: "Relatório de anúncios", robots: { index: false, follow: false } };

export default async function ReportPage(props: PageProps<"/r/[token]/[month]">) {
  const { token, month } = await props.params;
  if (!isMonthKey(month)) notFound();
  const db = await getDb();
  const client = await getClientByReportToken(db, token);
  if (!client) notFound();
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, client.workspaceId));
  const today = todayInTz(ws.timezone);
  if (!reportIsOpen(client, today)) return <ReportBlocked />;
  const plan = effectivePlan(ws, new Date(), today);
  const monthEndDay = monthEnd(month);
  // No grátis, meses mais antigos que o histórico do plano não abrem (o cliente vê só um aviso neutro).
  const start = historyStart(plan, today);
  if (start && monthEndDay < start) return <ReportBlocked />;

  const [report, months, results, reachRows, termRows] = await Promise.all([
    buildMonthlyReport(db, client, month, today),
    monthsWithData(db, client.id),
    listResults(db, client.workspaceId, client.id),
    db
      .select({ impressions: dailyMetrics.impressions, impressionShare: dailyMetrics.impressionShare, lostBudgetShare: dailyMetrics.lostBudgetShare, lostRankShare: dailyMetrics.lostRankShare })
      .from(dailyMetrics)
      .where(and(eq(dailyMetrics.clientId, client.id), gte(dailyMetrics.date, `${month}-01`), lte(dailyMetrics.date, monthEndDay))),
    db
      .select({ term: searchTerms.term, impressions: searchTerms.impressions, clicks: searchTerms.clicks, cost: searchTerms.cost, conversions: searchTerms.conversions })
      .from(searchTerms)
      .where(and(eq(searchTerms.clientId, client.id), gte(searchTerms.date, `${month}-01`), lte(searchTerms.date, monthEndDay))),
  ]);
  if (!report || !months.includes(month)) notFound();

  const result = results.find((r) => r.month === month) ?? null;
  const index = months.indexOf(month);
  const newer = months[index - 1];
  const older = months[index + 1];

  return (
    <ReportView
      clientName={client.name}
      copy={monthCopy(report)}
      report={report}
      budget={client.monthlyBudget}
      result={result}
      reach={weightedReach(reachRows)}
      topTerms={plan.features.searchInsights ? topTerms(searchTermSummary(termRows)) : []}
      brand={brandFor(ws, plan)}
      today={today}
      older={older ? { label: `Mês anterior (${monthName(older)})`, href: `/r/${token}/${older}` } : undefined}
      newer={newer ? { label: `Mês seguinte (${monthName(newer)})`, href: `/r/${token}/${newer}` } : undefined}
    />
  );
}
