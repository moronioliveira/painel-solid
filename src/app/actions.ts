"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { clients, workspaces } from "@/db/schema";
import { syncAlerts } from "@/lib/alerts/sync";
import { checkLogin, inviteMatches, signUp } from "@/lib/auth/login";
import { createSession, destroySession, requireUser } from "@/lib/auth/session";
import { addMonthsClamped } from "@/lib/access";
import { dailyToMonthly } from "@/lib/budget";
import { getClient } from "@/lib/clients";
import { isIsoDate, isMonthKey, todayInTz } from "@/lib/dates";
import { saveResult } from "@/lib/results";
import { decodeCsv, parseAdsCsv, parseNumber } from "@/lib/csv";
import { fullDate } from "@/lib/format";
import { ingestForClient, ingestPayloadSchema } from "@/lib/ingest";
import { generateIngestKey, generateReportToken } from "@/lib/keys";
import { isHexColor, LOGO_MAX_BYTES, LOGO_TYPES } from "@/lib/brand";
import { canAddClient, loadPlan, PLANS, signupOpen } from "@/lib/plans";
import { createCheckout, createPortal, isPaidPlan, stripeEnabled } from "@/lib/billing";
import { baseUrl } from "@/lib/base-url";
import { claimOnce, finishOnce, releaseOnce } from "@/lib/idempotency";
import { requestPasswordReset, resetPassword, sendVerification } from "@/lib/auth/recovery";
import { LEGAL_VERSION } from "@/content/legal";
import type { SessionUser } from "@/lib/auth/session";

/** Plano que vale agora para quem está logado. */
const planOf = async (user: SessionUser) => loadPlan(await getDb(), user.workspaceId, new Date(), todayInTz(user.timezone));

const limitMessage = (max: number) =>
  `Seu plano permite ${max} ${max === 1 ? "cliente ativo" : "clientes ativos"}. Arquive um cliente ou mude de plano em Conta.`;

/** `values` devolve o que foi digitado, porque o React limpa o formulário depois de cada envio. */
export type FormState = { error?: string; ok?: string; values?: Record<string, string> };

const text = (fd: FormData, name: string) => {
  const v = fd.get(name);
  return typeof v === "string" ? v.trim() : "";
};

/** "1.500,00" -> 1500; vazio -> null; inválido -> undefined. */
function money(raw: string): number | null | undefined {
  if (!raw) return null;
  if (!/\d/.test(raw) || raw.includes("-")) return undefined;
  const n = parseNumber(raw);
  return n > 0 && n < 100_000_000 ? Math.round(n * 100) / 100 : undefined;
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email");
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  const values = { email };
  if (!email || !password) return { error: "Preencha e-mail e senha.", values };
  const db = await getDb();
  const result = await checkLogin(db, email, password);
  if (!result.ok) {
    return {
      values,
      error:
        result.reason === "locked"
          ? "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo."
          : "E-mail ou senha incorretos.",
    };
  }
  await createSession(result.userId);
  redirect("/");
}

const SIGNUP_ERRORS = {
  missing_name: "Informe o seu nome.",
  invalid_email: "E-mail inválido.",
  weak_password: "A senha precisa de 10 a 200 caracteres.",
  email_taken: "Já existe uma conta com este e-mail. Use a tela de entrar.",
  rate_limited: "Muitos cadastros seguidos. Aguarde uma hora e tente de novo.",
  terms_required: "Para criar a conta, marque que leu e aceita os Termos de uso e a Política de privacidade.",
} as const;

export async function signUpAction(_: FormState, fd: FormData): Promise<FormState> {
  const name = text(fd, "name");
  const workspaceName = text(fd, "workspaceName");
  const email = text(fd, "email");
  const raw = (field: string) => (typeof fd.get(field) === "string" ? (fd.get(field) as string) : "");
  const password = raw("password");
  const values = { name, workspaceName, email, invite: text(fd, "invite") };
  // Cadastro aberto (SIGNUP_OPEN=true) ou só com o código de convite (SIGNUP_INVITE_CODE).
  const open = signupOpen();
  const expected = process.env.SIGNUP_INVITE_CODE;
  if (!open && !expected?.trim()) return { error: "O cadastro está fechado no momento.", values };
  if (!name || !workspaceName || !email || !password) return { error: "Preencha todos os campos.", values };
  if (!open && !inviteMatches(text(fd, "invite"), expected)) return { error: "Código de convite inválido.", values };
  if (password !== raw("passwordConfirm")) return { error: "As duas senhas não são iguais.", values };
  const h = await headers();
  const origin = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "desconhecido";
  const db = await getDb();
  const termsVersion = fd.get("acceptTerms") === "on" ? LEGAL_VERSION : null;
  const result = await signUp(db, { name, workspaceName, email, password, termsVersion }, origin);
  if (!result.ok) return { error: SIGNUP_ERRORS[result.reason], values };
  // Boas-vindas com o link de confirmação. Se o e-mail falhar, a conta funciona igual e a pessoa reenvia pelo painel.
  try {
    await sendVerification(db, result.userId);
  } catch (err) {
    console.error("Falha ao enviar a confirmação de e-mail", err);
  }
  await createSession(result.userId);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

/** Guarda a chave recém-criada por 10 minutos, só para a tela de configuração mostrá-la uma vez. */
async function flashKey(clientId: string, key: string) {
  (await cookies()).set(`ps_key_${clientId}`, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: `/clientes/${clientId}`,
    maxAge: 600,
  });
}

export async function saveClientAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = text(fd, "id");
  const name = text(fd, "name");
  const daily = money(text(fd, "dailyBudget"));
  const targetCpl = money(text(fd, "targetCpl"));
  const values = { name, monthlyBudget: text(fd, "monthlyBudget"), dailyBudget: text(fd, "dailyBudget"), targetCpl: text(fd, "targetCpl") };
  if (name.length < 2 || name.length > 120) return { values, error: "Informe o nome do cliente (2 a 120 caracteres)." };
  if (daily === undefined) return { values, error: "Verba diária inválida. Use um valor como 30 ou 32,50." };
  // A verba diária, quando preenchida, manda: o painel guarda o equivalente mensal.
  const monthlyBudget = daily ? dailyToMonthly(daily) : money(text(fd, "monthlyBudget"));
  if (monthlyBudget === undefined) return { values, error: "Verba mensal inválida. Use um valor como 900 ou 1.500,00." };
  if (daily) {
    values.monthlyBudget = dailyToMonthly(daily).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    values.dailyBudget = "";
  }
  if (targetCpl === undefined) return { values, error: "Meta de custo por lead inválida. Use um valor como 45 ou 37,50." };

  const db = await getDb();
  if (id) {
    const client = await getClient(db, user.workspaceId, id);
    if (!client) return { values, error: "Cliente não encontrado." };
    await db.update(clients).set({ name, monthlyBudget, targetCpl }).where(eq(clients.id, client.id));
    await syncAlerts(db, user.workspaceId, { clientId: client.id });
    revalidatePath("/", "layout");
    return { values, ok: daily ? `Alterações salvas. Verba mensal calculada: R$ ${values.monthlyBudget}.` : "Alterações salvas." };
  }

  const plan = await planOf(user);
  if (!(await canAddClient(db, user.workspaceId, plan))) return { values, error: limitMessage(plan.features.maxClients) };

  // Clique duplo em "Cadastrar" não cria o cliente duas vezes: o segundo pedido vai para o mesmo cliente.
  const claim = await claimOnce(db, user.workspaceId, "novo-cliente", text(fd, "requestId"));
  if (!claim.first) {
    if (claim.result) redirect(`/clientes/${claim.result}/config`);
    return { values, error: "Este cliente já está sendo cadastrado. Aguarde alguns segundos." };
  }

  const k = generateIngestKey();
  const [created] = await db
    .insert(clients)
    .values({
      workspaceId: user.workspaceId,
      name,
      monthlyBudget,
      targetCpl,
      ingestKeyHash: k.hash,
      ingestKeyHint: k.hint,
      reportToken: generateReportToken(),
    })
    .returning();
  await finishOnce(db, claim.key, created.id);
  await flashKey(created.id, k.key);
  redirect(`/clientes/${created.id}/config`);
}

export async function regenerateKeyAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return;
  // Clique duplo não gera duas chaves (a segunda invalidaria a que aparece na tela).
  if (!(await claimOnce(db, user.workspaceId, "nova-chave", text(fd, "requestId"))).first) redirect(`/clientes/${client.id}/config#envio`);
  const k = generateIngestKey();
  await db.update(clients).set({ ingestKeyHash: k.hash, ingestKeyHint: k.hint }).where(eq(clients.id, client.id));
  await flashKey(client.id, k.key);
  revalidatePath("/", "layout");
  redirect(`/clientes/${client.id}/config#envio`);
}

export async function regenerateReportLinkAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return;
  if (!(await claimOnce(db, user.workspaceId, "novo-link", text(fd, "requestId"))).first) redirect(`/clientes/${client.id}/config#relatorio`);
  await db.update(clients).set({ reportToken: generateReportToken() }).where(eq(clients.id, client.id));
  // Sem isto a tela continuaria mostrando o link antigo, que já não abre.
  revalidatePath("/", "layout");
  redirect(`/clientes/${client.id}/config#relatorio`);
}

export async function setActiveAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return;
  const active = text(fd, "active") === "1";
  if (active && !client.active) {
    const plan = await planOf(user);
    if (!(await canAddClient(db, user.workspaceId, plan))) redirect("/conta?limite=1#plano");
  }
  await db.update(clients).set({ active }).where(eq(clients.id, client.id));
  revalidatePath("/", "layout");
  redirect(active ? `/clientes/${client.id}` : "/");
}

export async function saveAccessAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return { error: "Cliente não encontrado." };
  if (!(await planOf(user)).features.accessControl) return { error: "O controle de acesso do cliente faz parte do plano Pro." };
  const paidRaw = text(fd, "paidUntil");
  const graceRaw = text(fd, "graceDays");
  const values = { paidUntil: paidRaw, graceDays: graceRaw };
  if (paidRaw && !isIsoDate(paidRaw)) return { values, error: "Data de vencimento inválida." };
  const graceDays = graceRaw === "" ? 5 : Number(graceRaw);
  if (!Number.isInteger(graceDays) || graceDays < 0 || graceDays > 60) return { values, error: "Tolerância precisa ser um número de 0 a 60 dias." };
  await db.update(clients).set({ paidUntil: paidRaw || null, graceDays }).where(eq(clients.id, client.id));
  revalidatePath("/", "layout");
  return { values, ok: "Acesso salvo." };
}

/** Registra mais um mês pago a partir do vencimento atual (ou de hoje, se já venceu ou não havia data). */
export async function renewAccessAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return;
  if (!(await planOf(user)).features.accessControl) redirect("/conta#plano");
  // Clique duplo registra um mês só, não dois.
  if (!(await claimOnce(db, user.workspaceId, "renovar", text(fd, "requestId"))).first) redirect(`/clientes/${client.id}/config#acesso`);
  const today = todayInTz(user.timezone);
  const from = client.paidUntil && client.paidUntil >= today ? client.paidUntil : today;
  await db.update(clients).set({ paidUntil: addMonthsClamped(from, 1) }).where(eq(clients.id, client.id));
  revalidatePath("/", "layout");
  redirect(`/clientes/${client.id}/config#acesso`);
}

export async function setSuspendedAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return;
  if (!(await planOf(user)).features.accessControl) redirect("/conta#plano");
  await db.update(clients).set({ accessSuspended: text(fd, "suspended") === "1" }).where(eq(clients.id, client.id));
  revalidatePath("/", "layout");
  redirect(`/clientes/${client.id}/config#acesso`);
}

export async function importCsvAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return { error: "Cliente não encontrado." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Escolha o arquivo CSV exportado do Google Ads." };
  if (file.size > 6 * 1024 * 1024) return { error: "Arquivo maior que 6 MB. Exporte um período menor." };

  const parsed = parseAdsCsv(decodeCsv(new Uint8Array(await file.arrayBuffer())));
  if (!parsed.ok) return { error: parsed.error };
  const payload = ingestPayloadSchema.safeParse({ from: parsed.from, to: parsed.to, rows: parsed.rows });
  if (!payload.success) {
    return { error: `Não consegui usar o arquivo: ${payload.error.issues[0]?.message ?? "formato inesperado"}.` };
  }
  const result = await ingestForClient(db, client, payload.data, "csv");
  await syncAlerts(db, user.workspaceId, { clientId: client.id });
  revalidatePath("/", "layout");
  return {
    ok: `Importado: ${result.rows} linhas de ${fullDate(parsed.from)} a ${fullDate(parsed.to)}. Os dados desse período foram substituídos.`,
  };
}

/** "12" -> 12; vazio -> null; inválido -> undefined. */
function count(raw: string): number | null | undefined {
  if (!raw) return null;
  if (!/^\d{1,7}$/.test(raw.replace(/\./g, ""))) return undefined;
  return Number(raw.replace(/\./g, ""));
}

export async function saveResultAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const month = text(fd, "month");
  const values = { month, leads: text(fd, "leads"), deals: text(fd, "deals"), revenue: text(fd, "revenue") };
  if (!isMonthKey(month)) return { values, error: "Escolha o mês." };
  if (month > todayInTz(user.timezone).slice(0, 7)) return { values, error: "Não dá para lançar resultado de um mês que ainda não começou." };
  const leads = count(values.leads);
  const deals = count(values.deals);
  const revenue = values.revenue === "0" || values.revenue === "0,00" ? null : money(values.revenue);
  if (leads === undefined) return { values, error: "Contatos recebidos precisa ser um número inteiro, como 24." };
  if (deals === undefined) return { values, error: "Contratos fechados precisa ser um número inteiro, como 3." };
  if (revenue === undefined) return { values, error: "Receita inválida. Use um valor como 4.500 ou 4.500,00." };
  if (leads != null && deals != null && deals > leads) return { values, error: "Há mais contratos fechados do que contatos recebidos. Confira os números." };
  const db = await getDb();
  const client = await getClient(db, user.workspaceId, text(fd, "id"));
  if (!client) return { values, error: "Cliente não encontrado." };
  await saveResult(db, { workspaceId: user.workspaceId, clientId: client.id, month, leads, deals, revenue });
  revalidatePath("/", "layout");
  const cleared = leads == null && deals == null && revenue == null;
  return { values, ok: cleared ? "Resultado do mês apagado." : "Resultado salvo." };
}

/** Marca do relatório (planos pagos): nome, cor e logo. Logo vazio mantém o atual; "remover" apaga. */
export async function saveBrandAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const plan = await planOf(user);
  const values = { brandName: text(fd, "brandName"), brandColor: text(fd, "brandColor") };
  if (!plan.features.ownBrand) return { values, error: `A marca própria no relatório faz parte do plano ${PLANS.pro.name}.` };
  if (values.brandName.length > 80) return { values, error: "O nome pode ter até 80 caracteres." };
  if (values.brandColor && !isHexColor(values.brandColor)) return { values, error: "Cor inválida. Use o seletor de cor." };

  let brandLogo: string | null | undefined;
  if (text(fd, "removeLogo") === "1") brandLogo = null;
  const file = fd.get("logo");
  if (file instanceof File && file.size > 0) {
    if (!(LOGO_TYPES as readonly string[]).includes(file.type)) return { values, error: "Envie a logo em PNG, JPG ou WebP." };
    if (file.size > LOGO_MAX_BYTES) return { values, error: "A logo precisa ter até 200 KB. Diminua o tamanho da imagem e tente de novo." };
    brandLogo = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }

  const db = await getDb();
  await db
    .update(workspaces)
    .set({ brandName: values.brandName || null, brandColor: values.brandColor || null, ...(brandLogo !== undefined ? { brandLogo } : {}) })
    .where(eq(workspaces.id, user.workspaceId));
  revalidatePath("/", "layout");
  return { values, ok: "Marca salva. Os relatórios dos seus clientes já mostram a mudança." };
}

/** Abre o pagamento da Stripe para assinar um plano. Quem já assina vai para o portal, onde troca de plano. */
export async function startCheckoutAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const plan = text(fd, "plan");
  if (!stripeEnabled() || !isPaidPlan(plan)) redirect("/conta#plano");
  const db = await getDb();
  const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, user.workspaceId));
  const url = await baseUrl();

  // Um único pagamento por clique: o código do formulário só abre um checkout; repetido, leva ao mesmo endereço.
  const claim = await claimOnce(db, ws.id, "checkout", text(fd, "requestId"));
  if (!claim.first) redirect(claim.result ?? "/conta?pagamento=andamento#plano");

  let target: string | null;
  try {
    const active = ws.stripeSubscriptionId && ["active", "trialing", "past_due"].includes(ws.stripeStatus ?? "");
    target = active
      ? await createPortal(db, { workspaceId: ws.id, baseUrl: url })
      : await createCheckout(db, { workspaceId: ws.id, userId: user.id, plan, baseUrl: url });
  } catch (err) {
    // Falhou antes de abrir o pagamento: libera o código para a pessoa tentar de novo.
    await releaseOnce(db, claim.key);
    throw err;
  }
  await finishOnce(db, claim.key, target ?? "/conta#plano");
  redirect(target ?? "/conta#plano");
}

/** Portal da Stripe: trocar de plano, atualizar o cartão, ver faturas ou cancelar. */
export async function openBillingPortalAction(): Promise<void> {
  const user = await requireUser();
  if (!stripeEnabled()) redirect("/conta#plano");
  const url = await createPortal(await getDb(), { workspaceId: user.workspaceId, baseUrl: await baseUrl() });
  redirect(url ?? "/conta#plano");
}

const RESET_ERRORS = {
  weak_password: "A senha precisa de 10 a 200 caracteres.",
  mismatch: "As duas senhas não são iguais.",
  invalid_link: "Este link venceu ou já foi usado. Peça um novo em Esqueci a senha.",
} as const;

/** Pede o link de troca de senha. A resposta é sempre a mesma, para não revelar quem tem conta. */
export async function requestResetAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email");
  const values = { email };
  if (!email) return { values, error: "Informe o e-mail da sua conta." };
  const h = await headers();
  const origin = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "desconhecido";
  const result = await requestPasswordReset(await getDb(), email, origin);
  if (result === "send_failed") console.error("Não foi possível enviar o e-mail de troca de senha.");
  return { values, ok: "Se existir uma conta com este e-mail, enviamos um link para criar uma senha nova. Ele vale por 1 hora; confira também a caixa de spam." };
}

/** Grava a senha nova pelo link do e-mail e já entra no painel. */
export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const raw = (name: string) => (typeof fd.get(name) === "string" ? (fd.get(name) as string) : "");
  const result = await resetPassword(await getDb(), text(fd, "token"), raw("password"), raw("passwordConfirm"));
  if (!result.ok) return { error: RESET_ERRORS[result.reason] };
  await createSession(result.userId);
  redirect("/");
}

/** Reenvia o link de confirmação de e-mail (no máximo um por minuto). */
export async function resendVerificationAction(): Promise<FormState> {
  const user = await requireUser();
  const result = await sendVerification(await getDb(), user.id);
  if (result === "already") return { ok: "O seu e-mail já está confirmado." };
  if (result === "throttled") return { ok: "Acabamos de enviar o link. Aguarde um minuto antes de pedir de novo." };
  if (result === "send_failed") return { error: "Não foi possível enviar agora. Tente de novo em alguns minutos." };
  return { ok: `Enviamos o link para ${user.email}. Confira também a caixa de spam.` };
}
