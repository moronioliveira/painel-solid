import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { pendingMigrations } from "../scripts/check-migrations.mjs";

const journal = JSON.parse(fs.readFileSync("drizzle/meta/_journal.json", "utf8")) as { entries: { tag: string; when: number }[] };
const at = (tag: string) => journal.entries.find((e) => e.tag === tag)!.when;

describe("trava de publicação por migração pendente", () => {
  it("o que aconteceu em 08/12: banco parado na 0005 e código com até a 0010", () => {
    expect(pendingMigrations(journal.entries, at("0005_dados_ads"))).toEqual([
      "0006_planos",
      "0007_stripe",
      "0008_idempotencia",
      "0009_emails",
      "0010_aceite_termos",
    ]);
  });
  it("banco em dia: nada pendente", () => {
    const last = journal.entries.at(-1)!.when;
    expect(pendingMigrations(journal.entries, last)).toEqual([]);
  });
  it("banco sem nenhuma migração: tudo pendente", () => {
    expect(pendingMigrations(journal.entries, null)).toHaveLength(journal.entries.length);
  });
  it("fora da produção da Vercel não bloqueia nada (computador, CI, previews)", () => {
    const out = execFileSync(process.execPath, ["scripts/check-migrations.mjs"], { env: { ...process.env, VERCEL_ENV: "preview" }, encoding: "utf8" });
    expect(out).toContain("Pulando");
  });
  it("produção sem DATABASE_URL falha em vez de publicar às cegas", () => {
    const env = { ...process.env, VERCEL_ENV: "production" } as NodeJS.ProcessEnv;
    delete env.DATABASE_URL;
    expect(() => execFileSync(process.execPath, ["scripts/check-migrations.mjs"], { env, stdio: "pipe" })).toThrow();
  });
});
