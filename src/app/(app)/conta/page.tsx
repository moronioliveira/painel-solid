import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { BrandForm } from "@/components/BrandForm";
import { PricingCards } from "@/components/PricingCards";
import { UpsellCard } from "@/components/UpsellCard";
import { getDb } from "@/db";
import { workspaces } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { isSafeLogo } from "@/lib/brand";
import { todayInTz } from "@/lib/dates";
import { fullDate } from "@/lib/format";
import { activeClientCount, checkoutUrl, effectivePlan, PLANS, salesContactUrl, type PlanKey } from "@/lib/plans";
import { openBillingPortalAction, startCheckoutAction } from "@/app/actions";
import { stripeEnabled } from "@/lib/billing";
import { newRequestId } from "@/lib/idempotency";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata: Metadata = { title: "Conta" };

export default async function AccountPage(props: PageProps<"/conta">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const db = await getDb();
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, user.workspaceId));
  const today = todayInTz(user.timezone);
  const plan = effectivePlan(ws, new Date(), today);
  const active = await activeClientCount(db, user.workspaceId);
  const max = plan.features.maxClients;
  const contact = salesContactUrl();
  const billing = stripeEnabled();
  // Assinatura viva na Stripe: troca de plano e cancelamento acontecem no portal.
  const subscribed = billing && !!ws.stripeSubscriptionId && ["active", "trialing", "past_due"].includes(ws.stripeStatus ?? "");
  const pastDue = ws.stripeStatus === "past_due";

  const status =
    plan.source === "trial"
      ? `Você está no teste grátis do Pro: ${plan.trialDaysLeft === 1 ? "falta 1 dia" : `faltam ${plan.trialDaysLeft} dias`}. Depois, a conta passa para o Grátis sem perder nenhum dado.`
      : plan.lapsed
        ? "O seu plano pago venceu e a conta voltou para o Grátis. Os dados continuam guardados: ao renovar, tudo volta a aparecer."
        : plan.source === "paid" && plan.paidUntil
          ? `Plano pago até ${fullDate(plan.paidUntil)}.`
          : plan.source === "paid"
            ? "Plano ativo, sem data de vencimento."
            : "Você está no Grátis. Assine para atender mais clientes e mandar o relatório com a sua marca.";

  function action(key: PlanKey) {
    const isCurrent = key === plan.key && plan.source !== "trial";
    if (isCurrent) return <span className="btn btn-quiet w-full cursor-default">Plano atual</span>;
    if (key === "free") return <span className="block text-center text-sm text-ink-3">{subscribed ? "Cancele no portal da assinatura" : "Sem cobrança"}</span>;
    if (billing) {
      return (
        <form action={subscribed ? openBillingPortalAction : startCheckoutAction}>
          <input type="hidden" name="plan" value={key} />
          <input type="hidden" name="requestId" value={newRequestId()} />
          <SubmitButton className={`btn w-full ${key === "pro" ? "btn-primary" : "btn-quiet"}`} pendingLabel={subscribed ? "Abrindo o portal…" : "Abrindo pagamento…"}>
            {subscribed ? `Mudar para o ${PLANS[key].name}` : `Assinar o ${PLANS[key].name}`}
          </SubmitButton>
        </form>
      );
    }
    const url = checkoutUrl(key) ?? contact;
    if (!url) return <span className="btn btn-quiet w-full cursor-default opacity-70">Assinatura em breve</span>;
    return (
      <a href={url} target="_blank" rel="noopener" className={`btn w-full ${key === "pro" ? "btn-primary" : "btn-quiet"}`}>
        {checkoutUrl(key) ? `Assinar o ${PLANS[key].name}` : `Falar sobre o ${PLANS[key].name}`}
      </a>
    );
  }

  return (
    <>
      <p className="eyebrow">Sua conta</p>
      <h1 className="mt-2 text-[36px] leading-[1.05] font-semibold sm:text-[52px]">Plano e marca</h1>

      {sp.assinatura === "ok" && (
        <p role="status" className="mt-6 max-w-[70ch] rounded-xl border border-good/40 bg-good/10 px-4 py-3 text-sm leading-relaxed text-good-ink">
          Pagamento recebido. O plano é liberado assim que a Stripe confirmar, normalmente em poucos segundos. Se ainda não mudou, recarregue a página.
        </p>
      )}
      {pastDue && (
        <p role="alert" className="mt-6 max-w-[70ch] rounded-xl border border-critical/40 bg-critical/10 px-4 py-3 text-sm leading-relaxed text-critical-ink">
          Não conseguimos cobrar a última mensalidade. Atualize o cartão em Gerenciar assinatura para não perder os recursos do plano.
        </p>
      )}
      {sp.pagamento === "andamento" && (
        <p role="status" className="mt-6 max-w-[70ch] rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm leading-relaxed">
          O pagamento já está sendo aberto por um clique anterior. Aguarde alguns segundos; se a página da Stripe não abrir, recarregue esta tela e clique uma vez.
        </p>
      )}
      {sp.limite && (
        <p role="alert" className="mt-6 max-w-[70ch] rounded-xl border border-warning/50 bg-warning/10 px-4 py-3 text-sm leading-relaxed">
          Você chegou ao limite de clientes ativos do seu plano. Arquive um cliente que não atende mais, ou mude de plano para reativar.
        </p>
      )}

      <section id="plano" className="mt-10 scroll-mt-24">
        <div className="panel grid gap-6 px-6 py-6 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:items-center">
          <div>
            <p className="text-sm text-ink-2">Plano que vale agora</p>
            <p className="mt-1 font-display text-[32px] leading-tight font-semibold">
              {plan.source === "trial" ? <>Pro <span className="text-gradient">em teste</span></> : plan.name}
            </p>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-ink-2">{status}</p>
            {subscribed && (
              <form action={openBillingPortalAction} className="mt-4">
                <SubmitButton pendingLabel="Abrindo o portal…">Gerenciar assinatura</SubmitButton>
              </form>
            )}
          </div>
          <div>
            <p className="flex items-baseline justify-between text-sm">
              <span className="text-ink-2">Clientes ativos</span>
              <span className="num font-semibold">{active} de {max}</span>
            </p>
            <div className="mt-2 h-2 rounded-full bg-ink/10" role="img" aria-label={`${active} de ${max} clientes ativos`}>
              <div
                className={`h-2 rounded-full ${active > max ? "bg-critical" : "bg-[image:var(--brand-gradient)]"}`}
                style={{ width: `${Math.min(100, (active / max) * 100)}%` }}
              />
            </div>
            {active > max && <p className="mt-2 text-[13px] text-critical-ink">Acima do limite: arquive {active - max} para cadastrar ou reativar clientes.</p>}
          </div>
        </div>

        <h2 className="mt-12 mb-6 text-[26px] font-semibold">Planos</h2>
        <PricingCards action={action} current={plan.source === "trial" ? undefined : plan.key} />
        <p className="mt-5 max-w-[75ch] text-[13px] leading-relaxed text-ink-3">
          Valores mensais, em reais.{" "}
          {billing
            ? "A cobrança é mensal, no cartão, pela Stripe. Você troca de plano, atualiza o cartão ou cancela quando quiser em Gerenciar assinatura."
            : "Depois do pagamento, a liberação do plano é feita pela equipe do Painel Solid."}{" "}
          Ao trocar para um plano menor, nada é apagado: os clientes acima do limite continuam guardados.
        </p>
      </section>

      <section id="marca" className="mt-16 scroll-mt-24">
        <h2 className="text-[26px] font-semibold">Marca do relatório</h2>
        <p className="mt-1 mb-6 max-w-[70ch] text-sm leading-relaxed text-ink-2">
          É o que o seu cliente vê no topo e no rodapé do relatório: o seu nome, a sua logo e a sua cor, sem a marca do Painel Solid.
        </p>
        {plan.features.ownBrand ? (
          <BrandForm name={ws.brandName} color={ws.brandColor} logo={isSafeLogo(ws.brandLogo) ? ws.brandLogo : null} fallbackName={ws.name} />
        ) : (
          <UpsellCard
            title="Relatório com a sua marca"
            text={`No Grátis, o relatório mostra o nome da sua conta e o selo "feito com o Painel Solid". No Pro, ele sai com a sua logo, o seu nome e a sua cor.`}
          />
        )}
      </section>
    </>
  );
}
