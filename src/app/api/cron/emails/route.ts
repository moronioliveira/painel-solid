import { getDb } from "@/db";
import { runDailyEmails } from "@/lib/email/lifecycle";

/**
 * Rotina diária dos e-mails automáticos, chamada pela Vercel Cron (vercel.json).
 * A Vercel manda "Authorization: Bearer <CRON_SECRET>"; sem esse segredo, ninguém de fora dispara a rotina.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return Response.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Não autorizado." }, { status: 401 });
  const result = await runDailyEmails(await getDb());
  return Response.json({ ok: true, ...result });
}
