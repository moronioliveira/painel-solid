/**
 * Muda o plano de uma conta (enquanto a cobrança não é automática).
 *   npm run plano -- email@cliente.com pro 2027-01-07   Pro pago até 07/01/2027
 *   npm run plano -- email@cliente.com studio           Studio sem vencimento
 *   npm run plano -- email@cliente.com free             volta para o Grátis
 */
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db";
import { users, workspaces } from "@/db/schema";
import { isIsoDate } from "@/lib/dates";
import { isPlanKey, PLANS } from "@/lib/plans";

async function main() {
  const [email, plan, until] = process.argv.slice(2);
  if (!email || !isPlanKey(plan) || (until && !isIsoDate(until))) {
    console.error("Uso: npm run plano -- email@cliente.com free|pro|studio [AAAA-MM-DD]");
    process.exit(1);
  }
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
  if (!user) throw new Error(`Nenhuma conta com o e-mail ${email}.`);
  await db.update(workspaces).set({ plan, planUntil: plan === "free" ? null : (until ?? null) }).where(eq(workspaces.id, user.workspaceId));
  console.log(`Conta de ${email}: plano ${PLANS[plan].name}${plan !== "free" ? (until ? `, pago até ${until}` : ", sem vencimento") : ""}.`);
  await closeDb();
  process.exit(0);
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await closeDb();
  process.exit(1);
});
