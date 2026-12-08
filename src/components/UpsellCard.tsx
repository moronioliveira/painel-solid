import Link from "next/link";

/** Recurso de plano pago visto por quem está no grátis: diz o que é e leva para os planos. */
export function UpsellCard({ title, text, plan = "Pro" }: { title: string; text: string; plan?: string }) {
  return (
    <div className="panel relative overflow-hidden px-6 py-6 [background:radial-gradient(90%_140%_at_100%_0%,color-mix(in_oklab,var(--color-brand)_14%,transparent),transparent_65%),var(--color-surface)]">
      <p className="eyebrow flex items-center gap-2">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        Plano {plan}
      </p>
      <h3 className="mt-3 text-[20px] font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-ink-2">{text}</p>
      <Link href="/conta#plano" className="btn btn-primary mt-5">Ver planos</Link>
    </div>
  );
}
