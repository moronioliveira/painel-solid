/**
 * Trava da publicação: no build de PRODUÇÃO da Vercel, confere se o banco já tem todas as migrações
 * da pasta drizzle/. Se faltar alguma, o build falha e a versão que está no ar continua no ar.
 * (Em 08/12/2026 um código novo subiu antes das migrações e derrubou o painel.)
 *
 * Fluxo certo: rodar `npm run db:migrate` no banco de produção ANTES de juntar na main.
 * Fora da produção da Vercel (computador, CI, previews), não faz nada.
 * Para pular de propósito, numa emergência: SKIP_MIGRATION_CHECK=1.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Migrações do journal que ainda não estão no banco, pela mesma regra do drizzle (data maior que a última aplicada). */
export function pendingMigrations(entries, lastAppliedAt) {
  return entries.filter((e) => lastAppliedAt === null || e.when > lastAppliedAt).map((e) => e.tag);
}

async function lastAppliedAt(url) {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 15, idle_timeout: 5 });
  try {
    const [{ exists }] = await sql`select to_regclass('drizzle.__drizzle_migrations') is not null as exists`;
    if (!exists) return null;
    const rows = await sql`select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1`;
    return rows[0] ? Number(rows[0].created_at) : null;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function main() {
  if (process.env.VERCEL_ENV !== "production") {
    console.log("Conferência de migrações: só roda no build de produção da Vercel. Pulando.");
    return;
  }
  if (process.env.SKIP_MIGRATION_CHECK === "1") {
    console.warn("Conferência de migrações PULADA (SKIP_MIGRATION_CHECK=1).");
    return;
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não está disponível no build de produção: não dá para conferir as migrações.");
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const journal = JSON.parse(fs.readFileSync(path.join(root, "drizzle", "meta", "_journal.json"), "utf8"));
  const pending = pendingMigrations(journal.entries, await lastAppliedAt(url));
  if (pending.length > 0) {
    console.error(
      [
        "",
        "PUBLICAÇÃO BLOQUEADA: o banco de produção ainda não tem estas migrações:",
        ...pending.map((t) => `  - ${t}`),
        "",
        "Este código depende delas; publicar agora quebraria o painel.",
        'Rode no seu computador:  $env:DATABASE_URL="<url de produção>"; npm run db:migrate',
        "e depois publique de novo (Redeploy na Vercel).",
        "",
      ].join("\n"),
    );
    process.exit(1);
  }
  console.log("Conferência de migrações: o banco de produção está em dia.");
}

// Só executa quando chamado direto (o teste importa a função sem rodar).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error("Conferência de migrações falhou:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
