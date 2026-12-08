import Image from "next/image";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { NavLink } from "@/components/NavLink";
import { ThemeToggle } from "@/components/ThemeToggle";
import { VividBackground } from "@/components/VividBackground";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";
import { getDb } from "@/db";
import { openAlerts } from "@/lib/alerts/sync";
import { requireUser } from "@/lib/auth/session";
import { getTheme, themeClass } from "@/lib/theme";
import { todayInTz } from "@/lib/dates";
import { loadPlan, planBadge } from "@/lib/plans";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const db = await getDb();
  const alertCount = (await openAlerts(db, user.workspaceId)).length;
  const theme = await getTheme();
  const plan = await loadPlan(db, user.workspaceId, new Date(), todayInTz(user.timezone));

  return (
    <div id="app-theme" className={`${themeClass(theme)} isolate min-h-screen text-ink`}>
      <VividBackground />
      {/* Cabeçalho de vidro escuro com a linha laranja da marca, nos dois temas. */}
      <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-[oklch(0.145_0.002_80/0.78)] text-white backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-4 px-4 sm:gap-8 sm:px-6">
          <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Painel Solid, visão geral">
            <Image
              src="/simbolo-solid.png"
              alt=""
              width={31}
              height={28}
              priority
              className="drop-shadow-[0_2px_10px_oklch(0.76_0.177_62/0.45)] transition-transform duration-300 group-hover:-rotate-6"
            />
            <span className="hidden font-display text-[16px] font-bold tracking-tight sm:inline">
              Painel <span className="text-gradient">Solid</span>
            </span>
          </Link>
          <nav className="flex min-w-0 items-center gap-4 sm:gap-6" aria-label="Principal">
            <NavLink href="/" exact>Visão geral</NavLink>
            <NavLink href="/alertas">
              Alertas
              {alertCount > 0 && (
                <span className="num rounded-full bg-brand px-1.5 text-xs leading-5 font-bold text-on-brand">{alertCount}</span>
              )}
            </NavLink>
            <NavLink href="/conta">
              Conta
              <span className={`hidden rounded-full px-2 text-[11px] leading-5 font-semibold sm:inline ${plan.source === "free" ? "bg-white/10 text-white/80" : "bg-[image:var(--brand-gradient)] text-on-brand"}`}>
                {planBadge(plan)}
              </span>
            </NavLink>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2 text-sm sm:gap-4">
            <ThemeToggle initial={theme} targetId="app-theme" />
            <span className="hidden text-white/65 md:inline">{user.name}</span>
            <form action={logoutAction}>
              <button type="submit" className="tap cursor-pointer px-1 text-white/65 hover:text-white">Sair</button>
            </form>
          </div>
        </div>
        <div className="brand-rule opacity-80" />
      </header>
      {!user.emailVerified && <VerifyEmailBanner email={user.email} />}
      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      <footer className="no-print mx-auto flex max-w-[1240px] flex-wrap gap-x-5 gap-y-1 px-4 pb-8 text-[13px] text-ink-3 sm:px-6">
        <Link href="/termos" className="hover:text-ink">Termos de uso</Link>
        <Link href="/privacidade" className="hover:text-ink">Política de privacidade</Link>
      </footer>
    </div>
  );
}
