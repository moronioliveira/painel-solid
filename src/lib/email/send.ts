/**
 * Envio de e-mail. Com RESEND_API_KEY, envia pelo Resend; sem ela, fora da Vercel, grava o e-mail em
 * .data/emails/ para conferência local (nada sai do computador). Na Vercel sem chave, não envia e avisa no log.
 * Remetente: EMAIL_FROM (ex.: "Painel Solid <avisos@seudominio.com.br>"), com o domínio verificado no Resend.
 */
import fs from "node:fs";
import path from "node:path";

export type Email = { to: string; subject: string; html: string; text: string };
export type SendResult = { ok: true; id: string } | { ok: false; reason: string };
export type Transport = (email: Email) => Promise<SendResult>;

const resend: Transport = async (email) => {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Painel Solid <onboarding@resend.dev>", ...email }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  return res.ok && body.id ? { ok: true, id: body.id } : { ok: false, reason: `Resend ${res.status}: ${body.message ?? "erro"}` };
};

/** Para o computador local: salva o HTML e o texto numa pasta, um arquivo por e-mail. */
const localFile: Transport = async (email) => {
  const dir = path.join(process.cwd(), ".data", "emails");
  fs.mkdirSync(dir, { recursive: true });
  const id = `${new Date().toISOString().replace(/[:.]/g, "-")}-${email.to.replace(/[^a-z0-9@.]/gi, "_")}`;
  fs.writeFileSync(path.join(dir, `${id}.html`), `<!-- Para: ${email.to} | Assunto: ${email.subject} -->\n${email.html}`);
  fs.writeFileSync(path.join(dir, `${id}.txt`), `Para: ${email.to}\nAssunto: ${email.subject}\n\n${email.text}`);
  return { ok: true, id: `local:${id}` };
};

let override: Transport | null = null;
/** Só para testes: troca o envio por uma função que guarda os e-mails. */
export function setTransportForTests(t: Transport | null) {
  override = t;
}

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY?.trim() || !process.env.VERCEL;
}

export async function sendEmail(email: Email): Promise<SendResult> {
  try {
    if (override) return await override(email);
    if (process.env.RESEND_API_KEY?.trim()) return await resend(email);
    if (!process.env.VERCEL) return await localFile(email);
    console.error("E-mail não enviado: RESEND_API_KEY não configurada.", email.subject);
    return { ok: false, reason: "envio de e-mail não configurado" };
  } catch (err) {
    console.error("Falha ao enviar e-mail", email.subject, err);
    return { ok: false, reason: err instanceof Error ? err.message : "erro" };
  }
}

/** Endereço público do painel para os links dos e-mails. */
export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
