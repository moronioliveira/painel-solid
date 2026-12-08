import Image from "next/image";
import type { ReactNode } from "react";
import { getTheme, themeClass } from "@/lib/theme";
import { VividBackground } from "./VividBackground";

/** O que o painel faz hoje. Só recursos que existem: nada de números ou depoimentos inventados. */
const FEATURES = [
  "Relatório do mês ou de 30 dias, com link e PDF, em linguagem que o cliente entende",
  "Alertas de verba, de conversões paradas e de script que deixou de enviar",
  "Link do relatório pausado sozinho quando o cliente atrasa o pagamento",
];

/** Moldura das telas de entrar e de criar conta, sobre o fundo vivo. O formulário fica num cartão de vidro. */
export async function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  const theme = await getTheme();
  return (
    <main className={`${themeClass(theme)} isolate grid min-h-screen text-ink lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]`}>
      <VividBackground />
      <section className="flex flex-col justify-between gap-10 px-6 pt-8 pb-4 sm:px-10 lg:px-16 lg:py-14">
        <div className="flex items-center gap-3">
          <Image src="/simbolo-solid.png" alt="" width={38} height={34} priority className="drop-shadow-[0_2px_14px_oklch(0.76_0.177_62/0.5)]" />
          <span className="font-display text-[19px] font-bold tracking-tight">
            Painel <span className="text-gradient">Solid</span>
          </span>
        </div>
        <div className="hidden lg:block">
          <p className="eyebrow">Para quem cuida do Google Ads de clientes</p>
          <h1 className="mt-5 max-w-[14ch] text-[clamp(40px,4.6vw,64px)] leading-[1.02] font-semibold">
            O relatório que o seu cliente <span className="text-gradient">entende.</span>
          </h1>
          <p className="mt-6 max-w-md text-[17px] leading-relaxed text-ink-2">
            Todos os clientes em uma tela, atualizados todo dia, e o resultado explicado sem termo técnico.
          </p>
          <ul className="mt-9 max-w-lg space-y-4">
            {FEATURES.map((f) => (
              <li key={f} className="flex gap-3 text-[15px] leading-snug">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[image:var(--brand-gradient)] text-on-brand" aria-hidden>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden font-mono text-[11.5px] tracking-[0.14em] text-ink-3 uppercase lg:block">
          Feito pela Solid Solutions ·{" "}
          <a href="/termos" className="hover:text-ink">Termos</a> ·{" "}
          <a href="/privacidade" className="hover:text-ink">Privacidade</a>
        </p>
      </section>
      <section className="flex items-start px-4 pb-12 sm:px-10 lg:items-center lg:px-16 lg:py-14">
        <div className="panel w-full max-w-md p-6 backdrop-blur-xl sm:p-9 lg:mx-auto">
          <h2 className="text-[26px] leading-tight font-semibold">{title}</h2>
          {children}
        </div>
      </section>
    </main>
  );
}
