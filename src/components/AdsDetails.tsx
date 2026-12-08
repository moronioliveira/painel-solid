import Link from "next/link";
import type { TermSummary } from "@/lib/ads-extras";
import { wasteThreshold } from "@/lib/ads-extras";
import { brl, conv, fullDate, int } from "@/lib/format";

const LEVEL: Record<string, { text: string; className: string }> = {
  BELOW_AVERAGE: { text: "Abaixo da média", className: "text-critical-ink" },
  AVERAGE: { text: "Na média", className: "text-ink-2" },
  ABOVE_AVERAGE: { text: "Acima da média", className: "text-good-ink" },
};
const MATCH: Record<string, string> = { EXACT: "Exata", PHRASE: "Frase", BROAD: "Ampla" };
const STATUS: Record<string, string> = { ENABLED: "Ativa", HIDDEN: "Oculta", REMOVED: "Removida" };

function Level({ value }: { value: string | null }) {
  const l = value ? LEVEL[value] : undefined;
  return l ? <span className={l.className}>{l.text}</span> : <span className="text-ink-3">—</span>;
}

export function ScriptUpdateHint({ clientId }: { clientId: string }) {
  return (
    <section className="panel mt-10 px-5 py-4 text-sm leading-relaxed">
      <h2 className="text-[17px] font-semibold">Termos de pesquisa, palavras-chave e medição</h2>
      <p className="mt-1 max-w-[70ch] text-ink-2">
        Este cliente ainda usa o script antigo. Cole o script atualizado no Google Ads para ver os termos pesquisados, o índice de qualidade,
        quanto a verba limita as campanhas e se a conversão está ligada.
      </p>
      <Link href={`/clientes/${clientId}/config#envio`} className="tap mt-2 underline underline-offset-4">Pegar o script atualizado</Link>
    </section>
  );
}

export function SearchTermsSection({ terms, periodLabel }: { terms: TermSummary[]; periodLabel: string }) {
  const wasted = terms.filter((t) => t.wasted);
  const wastedCost = wasted.reduce((a, t) => a + t.cost, 0);
  const wasteLimit = wasteThreshold(terms);
  return (
    <section id="pesquisas" className="mt-12 scroll-mt-32">
      <h2 className="text-[22px] font-semibold">Termos de pesquisa</h2>
      <p className="mt-1 mb-3 max-w-[70ch] text-sm leading-relaxed text-ink-2">
        O que as pessoas digitaram no Google antes de clicar, {periodLabel}. Só aparecem buscas com pelo menos um clique.
      </p>
      {terms.length === 0 ? (
        <p className="panel px-5 py-6 text-sm text-ink-2">Nenhuma busca com clique neste período.</p>
      ) : (
        <>
          {wasted.length > 0 && (
            <p className="mb-3 max-w-[70ch] rounded-md border border-warning bg-warning/10 px-4 py-2.5 text-sm leading-relaxed">
              <strong>{brl(wastedCost)}</strong> foram gastos em {wasted.length} {wasted.length === 1 ? "busca" : "buscas"} sem nenhuma conversão (cada uma gastou pelo menos{" "}
              {brl(wasteLimit)}, o que um contato custa em média). Veja se vale adicionar como palavra negativa.
            </p>
          )}
          <ul className="panel divide-y divide-line md:hidden">
            {terms.slice(0, 30).map((t) => (
              <li key={t.term} className="px-4 py-3">
                <p className="text-[15px] font-medium">{t.term}</p>
                {t.wasted && <span className="mt-1 inline-block rounded border border-warning px-1.5 py-0.5 text-[12px] text-ink-2">gasto sem conversão</span>}
                <p className="num mt-1 text-[13px] text-ink-2">
                  {int(t.clicks)} {t.clicks === 1 ? "clique" : "cliques"}, {brl(t.cost)}, {conv(t.conversions)} {t.conversions === 1 ? "conversão" : "conversões"}
                </p>
              </li>
            ))}
          </ul>
          <div className="panel hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="th pl-5">Busca</th>
                  <th className="th text-right">Cliques</th>
                  <th className="th text-right">Custo</th>
                  <th className="th pr-5 text-right">Conversões</th>
                </tr>
              </thead>
              <tbody>
                {terms.slice(0, 30).map((t) => (
                  <tr key={t.term} className="border-b border-line last:border-0">
                    <td className="td pl-5">
                      {t.term}
                      {t.wasted && <span className="ml-2 rounded border border-warning px-1.5 py-0.5 text-[12px] text-ink-2">gasto sem conversão</span>}
                    </td>
                    <td className="td num text-right">{int(t.clicks)}</td>
                    <td className="td num text-right">{brl(t.cost)}</td>
                    <td className="td num pr-5 text-right">{conv(t.conversions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {terms.length > 30 && <p className="mt-2 text-[13px] text-ink-3">Mostrando as 30 buscas com mais gasto de {terms.length}.</p>}
        </>
      )}
    </section>
  );
}

type Keyword = {
  keywordId: string;
  text: string;
  matchType: string;
  campaignName: string;
  qualityScore: number | null;
  adRelevance: string | null;
  landingPage: string | null;
  expectedCtr: string | null;
  clicks: number;
  cost: number;
  conversions: number;
};

export function KeywordsSection({ keywords }: { keywords: Keyword[] }) {
  const sorted = [...keywords].sort(
    (a, b) => (a.qualityScore ?? 99) - (b.qualityScore ?? 99) || b.cost - a.cost,
  );
  const low = keywords.filter((k) => k.qualityScore !== null && k.qualityScore <= 5).length;
  return (
    <section className="mt-12">
      <h2 className="text-[22px] font-semibold">Palavras-chave e índice de qualidade</h2>
      <p className="mt-1 mb-3 max-w-[70ch] text-sm leading-relaxed text-ink-2">
        Últimos 30 dias, só palavras com impressão. Índice baixo encarece o clique; os três componentes mostram onde mexer.
        {low > 0 && <> <strong className="text-ink">{low}</strong> com índice 5 ou menos.</>}
      </p>
      {keywords.length === 0 ? (
        <p className="panel px-5 py-6 text-sm text-ink-2">Nenhuma palavra-chave teve impressão nos últimos 30 dias.</p>
      ) : (
        <>
        <ul className="panel divide-y divide-line md:hidden">
          {sorted.slice(0, 40).map((k) => (
            <li key={k.keywordId} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">{k.text}</p>
                  <p className="text-[12px] text-ink-3">{MATCH[k.matchType] ?? k.matchType}, {k.campaignName}</p>
                </div>
                <span className={`num font-display text-[22px] font-semibold ${k.qualityScore !== null && k.qualityScore <= 5 ? "text-critical-ink" : ""}`} aria-label={`Índice de qualidade ${k.qualityScore ?? "não calculado"}`}>
                  {k.qualityScore ?? "—"}
                </span>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
                <dt className="text-ink-3">Anúncio</dt><dd><Level value={k.adRelevance} /></dd>
                <dt className="text-ink-3">Página</dt><dd><Level value={k.landingPage} /></dd>
                <dt className="text-ink-3">CTR esperada</dt><dd><Level value={k.expectedCtr} /></dd>
              </dl>
              <p className="num mt-1.5 text-[13px] text-ink-2">{brl(k.cost)}, {conv(k.conversions)} {k.conversions === 1 ? "conversão" : "conversões"}</p>
            </li>
          ))}
        </ul>
        <div className="panel hidden overflow-x-auto md:block">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="th pl-5">Palavra-chave</th>
                <th className="th text-right">Índice</th>
                <th className="th">Relevância do anúncio</th>
                <th className="th">Página de destino</th>
                <th className="th">CTR esperada</th>
                <th className="th text-right">Custo</th>
                <th className="th pr-5 text-right">Conversões</th>
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, 40).map((k) => (
                <tr key={k.keywordId} className="border-b border-line last:border-0">
                  <td className="td max-w-[280px] pl-5">
                    <div className="font-medium">{k.text}</div>
                    <div className="text-[13px] text-ink-3">{MATCH[k.matchType] ?? k.matchType} · {k.campaignName}</div>
                  </td>
                  <td className={`td num text-right font-semibold ${k.qualityScore !== null && k.qualityScore <= 5 ? "text-critical-ink" : ""}`}>
                    {k.qualityScore ?? <span className="font-normal text-ink-3">—</span>}
                  </td>
                  <td className="td"><Level value={k.adRelevance} /></td>
                  <td className="td"><Level value={k.landingPage} /></td>
                  <td className="td"><Level value={k.expectedCtr} /></td>
                  <td className="td num text-right">{brl(k.cost)}</td>
                  <td className="td num pr-5 text-right">{conv(k.conversions)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}

type Action = { actionId: string; name: string; status: string; category: string; primary: boolean; conversions30d: number; lastConversionDate: string | null };

export function ConversionActionsSection({ actions }: { actions: Action[] }) {
  const visible = actions.filter((a) => a.status !== "REMOVED").sort((a, b) => Number(b.primary) - Number(a.primary) || b.conversions30d - a.conversions30d);
  return (
    <section id="medicao" className="mt-12 scroll-mt-32">
      <h2 className="text-[22px] font-semibold">Medição de conversões</h2>
      <p className="mt-1 mb-3 max-w-[70ch] text-sm leading-relaxed text-ink-2">
        Ações de conversão da conta. Só as principais entram na coluna Conversões e orientam os lances.
      </p>
      {visible.length === 0 ? (
        <p className="panel px-5 py-6 text-sm text-ink-2">A conta não tem nenhuma ação de conversão.</p>
      ) : (
        <ul className="panel divide-y divide-line text-sm">
          {visible.map((a) => (
            <li key={a.actionId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3">
              <span>
                <span className="font-medium">{a.name}</span>
                <span className="ml-2 text-[13px] text-ink-2">
                  {a.primary ? "Principal" : "Secundária"} · {STATUS[a.status] ?? a.status}
                </span>
              </span>
              <span className="num text-[13px] text-ink-2">
                {conv(a.conversions30d)} nos últimos 30 dias
                {a.lastConversionDate ? `, a última em ${fullDate(a.lastConversionDate)}` : ", nenhuma registrada"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
