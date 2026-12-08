import Image from "next/image";
import Link from "next/link";
import { COMPANY, LEGAL_REVIEWED, LEGAL_UPDATED, type Block, type LegalDoc } from "@/content/legal";

/** Marca os trechos que dependem de revisão jurídica, para não passarem despercebidos na minuta. */
function Text({ value }: { value: string }) {
  const parts = value.split(/(\[A CONFIRMAR:[^\]]*\])/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("[A CONFIRMAR") ? (
          <mark key={i} className="rounded bg-warning/25 px-1 text-ink">{p}</mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function BlockView({ block }: { block: Block }) {
  if (typeof block === "string") return <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2"><Text value={block} /></p>;
  if ("list" in block) {
    return (
      <ul className="mt-3 list-disc space-y-2 pl-5 text-[15.5px] leading-relaxed text-ink-2 marker:text-accent-ink">
        {block.list.map((item) => <li key={item}><Text value={item} /></li>)}
      </ul>
    );
  }
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[560px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line">{block.head.map((h) => <th key={h} className="th">{h}</th>)}</tr>
        </thead>
        <tbody>
          {block.table.map((row) => (
            <tr key={row[0]} className="border-b border-line align-top last:border-0">
              <td className="px-3 py-3 font-semibold text-ink">{row[0]}</td>
              <td className="px-3 py-3 leading-relaxed text-ink-2"><Text value={row[1]} /></td>
              <td className="px-3 py-3 text-ink-2">{row[2]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Página de documento legal (termos, privacidade), no visual do produto e fácil de ler. */
export function LegalDocument({ doc, other }: { doc: LegalDoc; other: { href: string; label: string } }) {
  return (
    <div className="theme-dark min-h-screen bg-canvas text-ink">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-[820px] items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/simbolo-solid.png" alt="" width={30} height={27} />
            <span className="font-display text-[17px] font-bold tracking-tight">Painel <span className="text-gradient">Solid</span></span>
          </Link>
          <Link href={other.href} className="text-sm text-ink-2 underline underline-offset-4 hover:text-ink">{other.label}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-[820px] px-5 pt-12 pb-20">
        {!LEGAL_REVIEWED && (
          <p role="note" className="mb-8 rounded-xl border border-warning/50 bg-warning/10 px-4 py-3 text-sm leading-relaxed">
            <strong>Minuta em revisão.</strong> Este documento ainda passa por revisão jurídica; os trechos marcados serão definidos antes da versão final.
          </p>
        )}
        <p className="eyebrow">Última atualização: {LEGAL_UPDATED}</p>
        <h1 className="mt-3 text-[38px] leading-tight font-semibold sm:text-[48px]">{doc.title}</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-2">{doc.intro}</p>
        <nav aria-label="Seções" className="mt-8 rounded-xl border border-line px-5 py-4">
          <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.title}><a href={`#s${i + 1}`} className="text-ink-2 hover:text-ink">{s.title}</a></li>
            ))}
          </ol>
        </nav>
        {doc.sections.map((s, i) => (
          <section key={s.title} id={`s${i + 1}`} className="mt-12 scroll-mt-8">
            <h2 className="text-[22px] font-semibold">{s.title}</h2>
            {s.body.map((b, j) => <BlockView key={j} block={b} />)}
          </section>
        ))}
        <p className="mt-16 border-t border-line pt-6 text-sm text-ink-3">Dúvidas: {COMPANY.email}</p>
      </main>
    </div>
  );
}
