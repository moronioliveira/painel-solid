import Link from "next/link";
import { setActiveAction } from "@/app/actions";
import { BudgetMeter } from "@/components/BudgetMeter";
import { Delta } from "@/components/Delta";
import { levelFromAlerts, Signal, SignalIcon, type SignalLevel } from "@/components/Signal";
import { getDb } from "@/db";
import { accessLabel, accessState } from "@/lib/access";
import { syncAlerts } from "@/lib/alerts/sync";
import { requireUser } from "@/lib/auth/session";
import { todayInTz } from "@/lib/dates";
import { brl, change, conv, cpl, dateTime, fullDate, monthLabel } from "@/lib/format";
import { sumTotals } from "@/lib/metrics";
import { loadOverview } from "@/lib/overview";
import { loadPlan } from "@/lib/plans";
import { SubmitButton } from "@/components/SubmitButton";

const ORDER: Record<SignalLevel, number> = { critical: 0, warning: 1, ok: 2, nodata: 3 };

export default async function OverviewPage() {
  const user = await requireUser();
  const db = await getDb();
  await syncAlerts(db, user.workspaceId);
  const today = todayInTz(user.timezone);
  const { period, rows, archived, expectedShare } = await loadOverview(db, user.workspaceId, today);
  const plan = await loadPlan(db, user.workspaceId, new Date(), today);
  const overLimit = rows.length > plan.features.maxClients;
  const atLimit = rows.length >= plan.features.maxClients;
  // Aviso de plano: teste acabando, plano vencido ou clientes acima do limite.
  const planNotice = overLimit
    ? `Você tem ${rows.length} clientes ativos e o plano ${plan.name} permite ${plan.features.maxClients}. Os dados continuam guardados; para cadastrar ou reativar clientes, arquive alguns ou mude de plano.`
    : plan.lapsed
      ? "O seu plano pago venceu e a conta voltou para o Grátis. Renove para recuperar a marca própria, o relatório de 30 dias e os outros recursos."
      : plan.source === "trial" && plan.trialDaysLeft !== null && plan.trialDaysLeft <= 5
        ? `O seu teste do Pro termina em ${plan.trialDaysLeft} ${plan.trialDaysLeft === 1 ? "dia" : "dias"}. Assine para continuar com a sua marca no relatório e mais de um cliente.`
        : null;

  const withLevel = rows
    .map((r) => ({ ...r, level: levelFromAlerts(r.alerts, r.client.lastIngestAt !== null) }))
    .sort((a, b) => ORDER[a.level] - ORDER[b.level] || a.client.name.localeCompare(b.client.name, "pt-BR"));
  const total = sumTotals(rows.map((r) => r.current));
  const totalPrev = sumTotals(rows.map((r) => r.previous));
  const needAttention = withLevel.filter((r) => r.level === "critical" || r.level === "warning").length;
  const totalCpl = cpl(total.cost, total.conversions);
  // Clientes cujo link vence logo, já venceu ou está suspenso, com o mais urgente primeiro.
  const payments = rows
    .map((r) => ({ client: r.client, label: accessLabel(accessState(r.client, today)) }))
    .filter((p) => p.label.tone !== "ok")
    .sort((a, b) => (a.label.tone === b.label.tone ? 0 : a.label.tone === "critical" ? -1 : 1));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow first-letter:uppercase">{monthLabel(today)} · dados até {fullDate(period.to)}</p>
          <h1 className="mt-2 text-[36px] leading-[1.05] font-semibold sm:text-[52px]">Visão geral</h1>
          <p className="mt-1 text-sm text-ink-2">Comparação com os {period.prevLabel}.</p>
        </div>
        {atLimit ? (
          <Link href="/conta#plano" className="btn btn-quiet" title="Limite de clientes do plano atingido">
            Novo cliente <span className="rounded bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-accent-ink uppercase">Limite</span>
          </Link>
        ) : (
          <Link href="/clientes/novo" className="btn btn-primary">Novo cliente</Link>
        )}
      </div>

      {planNotice && (
        <div className="panel mt-6 flex flex-wrap items-center justify-between gap-4 border-brand/40 px-5 py-4">
          <p className="max-w-[80ch] text-sm leading-relaxed">{planNotice}</p>
          <Link href="/conta#plano" className="btn btn-primary">Ver planos</Link>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="panel mt-8 px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">Nenhum cliente cadastrado</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-2">
            Cadastre o primeiro cliente para receber a chave e o script que envia os dados do Google Ads para cá.
          </p>
          <Link href="/clientes/novo" className="btn btn-primary mt-5">Cadastrar cliente</Link>
        </div>
      ) : (
        <>
          <dl className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="panel px-6 py-5">
              <dt className="text-sm text-ink-2">Investido no mês</dt>
              <dd className="num mt-2 font-display text-[38px] leading-none font-semibold tracking-[-0.03em]">{brl(total.cost)}</dd>
              <dd className="mt-1 text-[13px]"><Delta value={change(total.cost, totalPrev.cost)} /></dd>
            </div>
            <div className="panel relative overflow-hidden border-brand/40 px-6 py-5 [background:radial-gradient(120%_120%_at_100%_0%,color-mix(in_oklab,var(--color-brand)_18%,transparent),transparent_60%),var(--color-surface)]">
              <dt className="text-sm text-ink-2">Conversões no mês</dt>
              <dd className="num mt-2 font-display text-[38px] leading-none font-semibold tracking-[-0.03em]">
                {conv(total.conversions)}
                {totalCpl !== null && <span className="ml-2 text-sm font-normal text-ink-2">a {brl(totalCpl)} cada</span>}
              </dd>
              <dd className="mt-1 text-[13px]"><Delta value={change(total.conversions, totalPrev.conversions)} goodWhen="up" /></dd>
            </div>
            <div className="panel px-6 py-5">
              <dt className="text-sm text-ink-2">Clientes que precisam de atenção</dt>
              <dd className="num mt-2 font-display text-[38px] leading-none font-semibold tracking-[-0.03em]">
                {needAttention} <span className="text-sm font-normal text-ink-2">de {rows.length}</span>
              </dd>
              <dd className="mt-1 text-[13px]">
                {needAttention > 0 ? (
                  <Link href="/alertas" className="tap underline underline-offset-4">Ver alertas</Link>
                ) : (
                  <span className="text-ink-2">Nenhum alerta aberto</span>
                )}
              </dd>
            </div>
          </dl>

          {payments.length > 0 && (
            <section className="panel mt-4 px-5 py-4" aria-labelledby="pagamentos">
              <h2 id="pagamentos" className="text-sm font-semibold">Acesso dos clientes ao relatório</h2>
              <ul className="mt-2 divide-y divide-line text-sm">
                {payments.map(({ client, label }) => (
                  <li key={client.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="flex items-center gap-2">
                      <SignalIcon level={label.tone === "muted" ? "nodata" : label.tone} />
                      <span className="font-medium">{client.name}</span>
                      <span className="text-ink-2">{label.text}</span>
                    </span>
                    <Link href={`/clientes/${client.id}/config#acesso`} className="tap underline underline-offset-4">Ver acesso</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Celular: cada cliente é um bloco que se toca inteiro. */}
          <ul className="mt-4 space-y-3 md:hidden" aria-label="Clientes">
            {withLevel.map(({ client, current, previous, alerts, level }) => {
              const cur = cpl(current.cost, current.conversions);
              return (
                <li key={client.id}>
                  <Link href={`/clientes/${client.id}`} className="panel block px-4 py-4 active:bg-surface-2">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-display text-[17px] font-semibold leading-snug">{client.name}</span>
                      <Signal level={level} />
                    </div>
                    {alerts[0] ? (
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-ink-2">{alerts[0].message}</p>
                    ) : level === "nodata" ? (
                      <p className="mt-1.5 text-[13px] text-ink-2">Aguardando o primeiro envio do script.</p>
                    ) : null}
                    {level !== "nodata" && (
                      <>
                        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <dt className="text-[12px] text-ink-3">Conversões</dt>
                            <dd className="num font-semibold">{conv(current.conversions)} <span className="text-[12px] font-normal"><Delta value={change(current.conversions, previous.conversions)} goodWhen="up" /></span></dd>
                          </div>
                          <div>
                            <dt className="text-[12px] text-ink-3">Custo por conversão</dt>
                            <dd className="num font-semibold">{cur === null ? "—" : brl(cur)}</dd>
                          </div>
                        </dl>
                        <div className="mt-3">
                          <BudgetMeter compact spent={current.cost} budget={client.monthlyBudget} expectedShare={expectedShare} />
                        </div>
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="panel relative mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[980px] border-collapse">
              <thead>
                <tr className="border-b border-line">
                  <th className="th pl-5">Cliente</th>
                  <th className="th">Situação</th>
                  <th className="th">Verba do mês</th>
                  <th className="th text-right">Conversões</th>
                  <th className="th text-right">Custo por conversão</th>
                  <th className="th pr-5">Último envio</th>
                </tr>
              </thead>
              <tbody>
                {withLevel.map(({ client, current, previous, alerts, level }) => {
                  const cur = cpl(current.cost, current.conversions);
                  const prev = cpl(previous.cost, previous.conversions);
                  return (
                    <tr key={client.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                      <td className="td max-w-[340px] pl-5">
                        <Link href={`/clientes/${client.id}`} className="font-semibold underline-offset-2 hover:underline">
                          {client.name}
                        </Link>
                        {alerts[0] && (
                          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-2">
                            {alerts[0].message}
                            {alerts.length > 1 && <span className="text-ink-3"> (+{alerts.length - 1})</span>}
                          </p>
                        )}
                        {level === "nodata" && (
                          <p className="mt-0.5 text-[13px] text-ink-2">
                            Aguardando o primeiro envio.{" "}
                            <Link href={`/clientes/${client.id}/config#envio`} className="underline underline-offset-2">Instalar o script</Link>
                          </p>
                        )}
                      </td>
                      <td className="td"><Signal level={level} /></td>
                      <td className="td">
                        {level === "nodata" ? <span className="text-ink-3">—</span> : (
                          <BudgetMeter compact spent={current.cost} budget={client.monthlyBudget} expectedShare={expectedShare} />
                        )}
                      </td>
                      <td className="td text-right">
                        <div className="num font-medium">{level === "nodata" ? "—" : conv(current.conversions)}</div>
                        {level !== "nodata" && (
                          <div className="text-[13px]"><Delta value={change(current.conversions, previous.conversions)} goodWhen="up" /></div>
                        )}
                      </td>
                      <td className="td text-right">
                        <div className="num font-medium">{cur === null ? "—" : brl(cur)}</div>
                        <div className="text-[13px]">
                          {cur !== null && prev !== null ? (
                            <Delta value={change(cur, prev)} goodWhen="down" />
                          ) : client.targetCpl ? (
                            <span className="num text-ink-3">meta {brl(client.targetCpl)}</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="td num pr-5 whitespace-nowrap text-ink-2">
                        {client.lastIngestAt ? dateTime(client.lastIngestAt, user.timezone) : "nunca"}
                        {client.lastIngestSource === "csv" && <span className="text-ink-3"> (CSV)</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 flex items-center gap-2 text-[13px] text-ink-2">
            <span className="inline-block h-3.5 w-0.5 rounded-full bg-ink" aria-hidden />
            Na régua da verba, o traço escuro marca onde o gasto estaria hoje se a verba fosse usada por igual ao longo do mês.
          </p>
        </>
      )}

      {archived.length > 0 && (
        <details className="mt-10">
          <summary className="tap cursor-pointer text-sm font-semibold text-ink-2">Clientes arquivados ({archived.length})</summary>
          <ul className="mt-2 divide-y divide-line border-y border-line text-sm">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-1">
                <span>{c.name}</span>
                <form action={setActiveAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="active" value="1" />
                  <SubmitButton className="tap cursor-pointer px-1 underline underline-offset-4" pendingLabel="Reativando…">Reativar</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
