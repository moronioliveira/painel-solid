import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PricingCards } from "@/components/PricingCards";
import { VividBackground } from "@/components/VividBackground";
import { PLANS, TRIAL_DAYS, type PlanKey } from "@/lib/plans";

export const metadata: Metadata = {
  title: { absolute: "Painel Solid: relatório de Google Ads que o seu cliente entende" },
  description:
    "Para freelancers e gestores de Google Ads: todos os clientes em uma tela, alertas antes do problema e relatório em linguagem simples, com a sua marca.",
  robots: { index: true, follow: true },
};

const BENEFITS = [
  {
    title: "Relatório que o cliente entende",
    text: "Contatos, custo de cada contato e quanto voltou do investimento, em frases simples. Por link ou em PDF, com a sua logo.",
    icon: "M4 19V5m0 14h16M8 15l3-3 3 2 5-6",
  },
  {
    title: "Alertas antes do cliente reclamar",
    text: "Verba acabando antes do fim do mês, dias seguidos sem conversão, campanha sem aparecer e script que parou de enviar.",
    icon: "M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  },
  {
    title: "Cobrança que se resolve sozinha",
    text: "Marque até quando o cliente pagou. Venceu, o link do relatório mostra só um aviso para falar com você.",
    icon: "M3 10h18M7 15h3M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  },
];

const STEPS = [
  { title: "Cadastre o cliente", text: "Nome, verba do mês e, se quiser, a meta de custo por contato." },
  { title: "Cole o script no Google Ads", text: "Uma vez por cliente. Ele só lê os números e envia todo dia; não altera campanhas, lances nem orçamentos." },
  { title: "Mande o link", text: "O cliente abre no celular, vê o resultado do mês e salva em PDF. Você acompanha tudo no painel." },
];

const FAQ = [
  ["O script mexe nas campanhas do meu cliente?", "Não. Ele só lê os números da conta e envia para o painel uma vez por dia. Não altera campanhas, lances, orçamentos nem anúncios."],
  ["Preciso de cartão para testar?", `Não. A conta nova já começa com ${TRIAL_DAYS} dias do plano Pro liberados. Depois, ela segue no Grátis, sem perder dados, ou você assina.`],
  ["Funciona com Meta Ads ou outras plataformas?", "Por enquanto, só com Google Ads."],
  ["O meu cliente precisa criar conta?", "Não. Ele recebe um link só de leitura, que abre no celular e vira PDF."],
  ["O que acontece se eu cancelar?", "A conta volta para o Grátis. Nada é apagado: os clientes acima do limite ficam guardados e voltam a aparecer quando você assinar de novo."],
];

export default function SitePage() {
  const cta = (key: PlanKey) => (
    <Link href="/cadastro" className={`btn w-full ${key === "pro" ? "btn-primary" : "btn-quiet"}`}>
      {key === "free" ? "Começar grátis" : `Testar o ${PLANS[key].name} grátis`}
    </Link>
  );

  return (
    <div className="theme-dark isolate min-h-screen text-ink">
      <VividBackground />

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[oklch(0.145_0.002_80/0.72)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/simbolo-solid.png" alt="" width={34} height={30} priority className="drop-shadow-[0_2px_12px_oklch(0.76_0.177_62/0.5)]" />
            <span className="font-display text-[18px] font-bold tracking-tight">Painel <span className="text-gradient">Solid</span></span>
          </Link>
          <nav className="ml-6 hidden items-center gap-7 text-sm text-ink-2 md:flex" aria-label="Seções">
            <a href="#como-funciona" className="hover:text-ink">Como funciona</a>
            <a href="#planos" className="hover:text-ink">Planos</a>
            <a href="#duvidas" className="hover:text-ink">Dúvidas</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="btn btn-quiet">Entrar</Link>
            <Link href="/cadastro" className="btn btn-primary hidden sm:inline-flex">Começar grátis</Link>
          </div>
        </div>
      </header>

      <main>
        {/* Promessa */}
        <section className="mx-auto grid max-w-[1200px] items-center gap-14 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pt-24 lg:pb-28">
          <div>
            <p className="eyebrow">Para freelancers e gestores de Google Ads</p>
            <h1 className="mt-5 text-[clamp(42px,6vw,76px)] leading-[0.98] font-semibold">
              Seu cliente entende o resultado. <span className="text-gradient">E continua com você.</span>
            </h1>
            <p className="mt-7 max-w-[56ch] text-[18px] leading-relaxed text-ink-2">
              Os números do Google Ads de todos os seus clientes em uma tela, alertas antes do problema e um relatório em linguagem simples, com a sua marca, pronto para mandar por link ou PDF.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/cadastro" className="btn btn-primary min-h-12 px-6 text-[15px]">Começar grátis por {TRIAL_DAYS} dias</Link>
              <Link href="/demo" className="btn btn-quiet min-h-12 px-6 text-[15px]">Ver um relatório de exemplo</Link>
            </div>
            <p className="mt-4 text-[13px] text-ink-3">Sem cartão. O script só lê os dados: não mexe nas campanhas.</p>
          </div>
          <ProductPreview />
        </section>

        {/* O problema que resolve */}
        <section className="border-y border-line bg-[oklch(0.17_0.003_70/0.6)]">
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-24">
            <p className="eyebrow">01 / Por que assinar</p>
            <h2 className="mt-4 max-w-[22ch] text-[clamp(32px,4vw,52px)] leading-[1.05] font-semibold">
              O cliente não quer CPC nem CTR. Ele quer saber se o anúncio trouxe cliente.
            </h2>
            <ul className="mt-12 grid gap-4 md:grid-cols-3">
              {BENEFITS.map((b) => (
                <li key={b.title} className="panel px-6 py-7">
                  <span className="grid size-11 place-items-center rounded-xl bg-brand/15 text-accent-ink ring-1 ring-brand/30" aria-hidden>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d={b.icon} />
                    </svg>
                  </span>
                  <h3 className="mt-5 text-[20px] font-semibold">{b.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{b.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20 sm:px-8 lg:py-24">
          <p className="eyebrow">02 / Como funciona</p>
          <h2 className="mt-4 text-[clamp(32px,4vw,52px)] leading-[1.05] font-semibold">Três passos, uma vez por cliente.</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="panel relative overflow-hidden px-6 py-7">
                <span className="font-mono text-[13px] tracking-[0.14em] text-accent-ink">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 text-[20px] font-semibold">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.text}</p>
                <span className="pointer-events-none absolute -right-3 -bottom-8 font-display text-[120px] leading-none font-bold text-ink/[0.04]" aria-hidden>{i + 1}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Planos */}
        <section id="planos" className="border-t border-line bg-[oklch(0.17_0.003_70/0.6)]">
          <div className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20 sm:px-8 lg:py-24">
            <p className="eyebrow">03 / Planos</p>
            <h2 className="mt-4 text-[clamp(32px,4vw,52px)] leading-[1.05] font-semibold">Comece grátis. Assine quando a carteira crescer.</h2>
            <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2">
              Toda conta nova tem {TRIAL_DAYS} dias do Pro para testar com clientes de verdade, sem cartão.
            </p>
            <div className="mt-14">
              <PricingCards action={cta} />
            </div>
          </div>
        </section>

        {/* Dúvidas */}
        <section id="duvidas" className="mx-auto max-w-[860px] scroll-mt-20 px-5 py-20 sm:px-8 lg:py-24">
          <p className="eyebrow">04 / Dúvidas</p>
          <h2 className="mt-4 text-[clamp(32px,4vw,48px)] leading-[1.05] font-semibold">Perguntas frequentes</h2>
          <div className="mt-10 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">
                  {q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong text-accent-ink transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-ink-2">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Chamada final */}
        <section className="mx-auto max-w-[1200px] px-5 pb-24 sm:px-8">
          <div className="panel relative overflow-hidden border-brand/40 px-8 py-14 text-center [background:radial-gradient(70%_120%_at_50%_0%,color-mix(in_oklab,var(--color-brand)_26%,transparent),transparent_70%),var(--color-surface)] sm:px-14">
            <h2 className="mx-auto max-w-[20ch] text-[clamp(30px,4vw,50px)] leading-[1.05] font-semibold">
              Mande o próximo relatório <span className="text-gradient">com a sua marca.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-[52ch] text-[16px] text-ink-2">Crie a conta, cadastre um cliente e veja o relatório pronto.</p>
            <Link href="/cadastro" className="btn btn-primary mt-8 min-h-12 px-7 text-[15px]">Começar grátis por {TRIAL_DAYS} dias</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-ink-3 sm:px-8">
          <span>Painel Solid, um produto da Solid Solutions.</span>
          <span className="flex gap-5">
            <Link href="/demo" className="hover:text-ink">Relatório de exemplo</Link>
            <Link href="/termos" className="hover:text-ink">Termos de uso</Link>
            <Link href="/privacidade" className="hover:text-ink">Privacidade</Link>
            <Link href="/login" className="hover:text-ink">Entrar</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

/** Ilustração do produto: um relatório e um alerta de exemplo, com números fictícios avisados na tela. */
function ProductPreview() {
  const weeks = [5, 7, 6, 9, 4];
  return (
    <div className="relative mx-auto w-full max-w-[520px]" aria-label="Exemplo de relatório, com dados fictícios" role="img">
      <div className="absolute -inset-6 -z-10 rounded-[40px] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-brand)_35%,transparent),transparent)] blur-2xl" />
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white text-[#141414] shadow-[0_40px_90px_-40px_oklch(0_0_0/0.8)] [transform:perspective(1200px)_rotateY(-6deg)_rotateX(3deg)]">
        <div className="flex items-center gap-2.5 bg-black px-5 py-3 text-white">
          <span className="grid size-6 place-items-center rounded-md bg-[image:var(--brand-gradient)] text-[11px] font-bold text-[#1a1208]">S</span>
          <span className="text-[13px] font-semibold">Sua marca aqui</span>
        </div>
        <div className="h-[3px] bg-[image:var(--brand-gradient)]" />
        <div className="px-6 pt-5 pb-6">
          <p className="text-[12px] text-[#52514e]">Relatório de anúncios no Google, novembro</p>
          <p className="mt-0.5 font-display text-[19px] font-semibold">Escritório de advocacia</p>
          <div className="mt-4 flex items-end justify-between gap-4 border-t-2 border-[#141414] pt-4">
            <div>
              <p className="font-display text-[56px] leading-[0.9] font-semibold tracking-[-0.04em]">31</p>
              <p className="mt-1 text-[13px] font-medium">contatos pelos anúncios</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-5 text-[12px]">
              <div><dt className="text-[#52514e]">Cada contato</dt><dd className="font-display text-[16px] font-semibold">R$ 24</dd></div>
              <div><dt className="text-[#52514e]">Investido</dt><dd className="font-display text-[16px] font-semibold">R$ 744</dd></div>
            </dl>
          </div>
          <p className="mt-3 text-[12px] text-[#006300]">▲ 18% mais contatos que em outubro</p>
          <ul className="mt-4 flex h-20 items-end gap-3 border-b border-[#8f8d86]" aria-hidden>
            {weeks.map((w, i) => (
              <li key={i} className="flex-1">
                <span className="mx-auto block w-5 rounded-t bg-[#2a78d6]" style={{ height: `${(w / 9) * 72}px` }} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-[#6f6e68]">Exemplo com dados fictícios.</p>
        </div>
      </div>
      <div className="panel absolute -bottom-8 -left-4 w-[260px] px-4 py-3.5 backdrop-blur-xl sm:-left-10">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="size-2 rounded-full bg-warning shadow-[0_0_10px_var(--color-warning)]" aria-hidden />
          Verba acabando
        </p>
        <p className="mt-1 text-[12px] leading-snug text-ink-2">No ritmo atual, a verba do mês acaba por volta do dia 24.</p>
      </div>
    </div>
  );
}
