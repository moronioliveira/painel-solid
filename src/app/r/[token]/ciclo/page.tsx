import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { ReportBlocked } from "@/components/ReportBlocked";
import { getDb } from "@/db";
import { workspaces } from "@/db/schema";
import { reportIsOpen } from "@/lib/access";
import { getClientByReportToken } from "@/lib/clients";
import { dataRange, listCycles } from "@/lib/cycles";
import { todayInTz } from "@/lib/dates";
import { effectivePlan } from "@/lib/plans";

/** Link curto do relatório de 30 dias: abre o ciclo mais recente. */
export default async function CycleIndex(props: PageProps<"/r/[token]/ciclo">) {
  const { token } = await props.params;
  const db = await getDb();
  const client = await getClientByReportToken(db, token);
  if (!client) notFound();
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, client.workspaceId));
  const today = todayInTz(ws.timezone);
  if (!reportIsOpen(client, today) || !effectivePlan(ws, new Date(), today).features.cycleReport) return <ReportBlocked />;
  const range = await dataRange(db, client.id);
  const latest = range ? listCycles(range.first, range.last, today).at(-1) : undefined;
  if (!latest) return <ReportBlocked reason="empty" />;
  redirect(`/r/${token}/ciclo/${latest.number}`);
}
