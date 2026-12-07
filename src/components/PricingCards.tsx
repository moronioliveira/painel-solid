import type { ReactNode } from "react";
import { PLAN_ORDER, PLANS, type PlanKey } from "@/lib/plans";

/** Os três planos lado a lado. Usado na página de venda e na tela da conta; o botão de cada um vem de fora. */
export function PricingCards({ action, current }: { action: (plan: PlanKey) => ReactNode; current?: PlanKey }) {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {PLAN_ORDER.map((key) => {
        const p = PLANS[key];
        const featured = key === "pro";
        return (
          <li
            key={key}
            className={`panel relative flex flex-col px-6 py-7 ${
              featured
                ? "border-brand/50 [background:radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--color-brand)_20%,transparent),transparent_70%),var(--color-surface)] md:-translate-y-2"
                : ""
            }`}
          >
            {featured && (
              <span className="absolute -top-3 left-6 rounded-full bg-[image:var(--brand-gradient)] px-3 py-1 text-[11px] font-bold tracking-wide text-on-brand uppercase">
                Mais escolhido
              </span>
            )}
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[22px] font-semibold">{p.name}</h3>
              {current === key && <span className="font-mono text-[11px] tracking-[0.12em] text-accent-ink uppercase">Seu plano</span>}
            </div>
            <p className="mt-1 text-sm text-ink-2">{p.tagline}</p>
            <p className="mt-6 flex items-baseline gap-1.5">
              <span className="num font-display text-[44px] leading-none font-semibold tracking-[-0.03em]">
                {p.price === 0 ? "R$ 0" : `R$ ${p.price}`}
              </span>
              <span className="text-sm text-ink-3">{p.price === 0 ? "para sempre" : "por mês"}</span>
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 text-[14.5px]">
              {p.highlights.map((h) => (
                <li key={h} className="flex gap-2.5">
                  <svg className="mt-1 shrink-0 text-accent-ink" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {h}
                </li>
              ))}
            </ul>
            <div className="mt-7">{action(key)}</div>
          </li>
        );
      })}
    </ul>
  );
}
