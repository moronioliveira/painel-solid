/** Modelos dos e-mails, com a identidade do painel. Cada um tem versão em HTML e em texto puro. */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, paragraphs: string[], cta: { label: string; url: string } | null, footnote?: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f3ef;font-family:Arial,Helvetica,sans-serif;color:#141414">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3ef;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0b0b0b;padding:18px 28px;color:#ffffff;font-size:17px;font-weight:bold">Painel <span style="color:#ff9a1f">Solid</span></td></tr>
<tr><td style="height:3px;background:linear-gradient(90deg,#ff8a1f,#ffc94d);background-color:#ff9a1f;line-height:3px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 8px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${esc(title)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#33322f">${esc(p)}</p>`).join("\n")}
${cta ? `<p style="margin:24px 0 8px"><a href="${esc(cta.url)}" style="display:inline-block;background:#ff9a1f;color:#1a1208;text-decoration:none;font-weight:bold;font-size:15px;padding:13px 22px;border-radius:9px">${esc(cta.label)}</a></p>
<p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:#6f6e68">Se o botão não abrir, copie este endereço no navegador:<br>${esc(cta.url)}</p>` : ""}
</td></tr>
<tr><td style="padding:22px 28px 28px;font-size:12px;line-height:1.5;color:#6f6e68">${esc(footnote ?? "Você recebeu este e-mail porque tem uma conta no Painel Solid.")}</td></tr>
</table></td></tr></table></body></html>`;
}

function text(title: string, paragraphs: string[], cta: { label: string; url: string } | null): string {
  return [title, "", ...paragraphs.flatMap((p) => [p, ""]), ...(cta ? [`${cta.label}: ${cta.url}`] : [])].join("\n");
}

function build(subject: string, title: string, paragraphs: string[], cta: { label: string; url: string } | null, footnote?: string) {
  return { subject, html: layout(title, paragraphs, cta, footnote), text: text(title, paragraphs, cta) };
}

export const resetPasswordEmail = (url: string) =>
  build(
    "Redefinir a sua senha do Painel Solid",
    "Redefinir a senha",
    ["Recebemos um pedido para trocar a senha da sua conta. O link abaixo vale por 1 hora e funciona uma única vez."],
    { label: "Criar uma senha nova", url },
    "Se você não pediu a troca, ignore este e-mail: a sua senha continua a mesma.",
  );

export const verifyEmail = (name: string, url: string) =>
  build(
    "Confirme o seu e-mail no Painel Solid",
    `Boas-vindas, ${name.split(" ")[0]}!`,
    [
      "A sua conta está pronta e o teste do plano Pro já está liberado por 14 dias.",
      "Confirme o seu e-mail para receber os avisos importantes da conta, como o fim do teste e problemas na cobrança.",
    ],
    { label: "Confirmar e-mail", url },
    "Se você não criou esta conta, ignore este e-mail.",
  );

export const trialEndingEmail = (daysLeft: number, url: string) =>
  build(
    `O seu teste do Pro termina em ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`,
    `Faltam ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"} de teste`,
    [
      "Depois do teste, a conta passa para o plano Grátis: continua funcionando com 1 cliente e o relatório leva a marca do Painel Solid.",
      "Para manter a sua marca no relatório, o relatório de 30 dias e mais clientes, assine o Pro. Nenhum dado é apagado em nenhum caso.",
    ],
    { label: "Ver os planos", url },
  );

export const trialEndedEmail = (url: string) =>
  build(
    "O seu teste do Pro terminou",
    "O teste terminou",
    [
      "A sua conta agora está no plano Grátis. Os seus dados e clientes continuam guardados.",
      "Quando quiser voltar a enviar o relatório com a sua marca e atender mais clientes, é só assinar.",
    ],
    { label: "Assinar o Pro", url },
  );

export const paymentFailedEmail = (url: string) =>
  build(
    "Não conseguimos cobrar a mensalidade do Painel Solid",
    "Problema na cobrança",
    [
      "A última cobrança da sua assinatura não foi aprovada. A Stripe vai tentar de novo nos próximos dias.",
      "Para não perder os recursos do seu plano, atualize o cartão em Conta, no botão Gerenciar assinatura.",
    ],
    { label: "Atualizar o cartão", url },
  );
