# Relatório de 30 dias: plano

**Spec:** `docs/superpowers/specs/2026-12-01-relatorio-30-dias-design.md`
**Stack:** Next.js 16, Drizzle, Vitest. Sem dependência nova e sem mudança no banco.

## Restrições

- Textos em português simples, para o cliente final.
- Datas em string ISO; "hoje" nunca entra nos números.
- Toda consulta filtra pelo cliente achado pelo token do relatório.

## Tarefas

1. **Ciclos** (`src/lib/cycles.ts`, `tests/cycles.test.ts`)
   - `listCycles(first, last, today): Cycle[]`, `parseCycleNumber(s): number | null`
   - `dataRange(db, clientId)`, `buildCycleReport(db, client, cycle, today): PeriodReport | null`
2. **Textos por período** (`src/lib/report-copy.ts`, `report-view.ts`, `ReportView.tsx`, demo e rota mensal)
   - `monthCopy`, `cycleCopy`; `comparison(t, p, when)` recebe "em setembro" / "no 1º ciclo"
   - `weeklyTotals(daily, from, to, size = 7)`; ciclo com até 10 dias mostra um bloco por dia
3. **Rotas e botão** (`src/app/r/[token]/ciclo/page.tsx`, `ciclo/[n]/page.tsx`, página do cliente)
4. **Link curto** (`defaultReportMonth(months, today)` em `src/lib/report.ts`)
5. **Conferência:** testes, tipos, lint, build e navegador com banco de teste.

## Casos para vigiar (cada um com teste)

- Ciclo atravessando mês e ano (25/12 a 23/01).
- Primeiro dado hoje, ou cliente sem dados: nenhum ciclo.
- Campanha parada: não criar ciclos vazios depois do último dado.
- Linhas zeradas de CSV não definem o início do 1º ciclo.
- Número de ciclo inválido na URL (`0`, `abc`, `1.5`): página não encontrada.
