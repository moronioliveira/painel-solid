# Painel Solid

> 🔗 **Sistema no ar (demonstração):** https://painel-solid.vercel.app/demo

![Relatório de demonstração do Painel Solid](docs/screenshot.jpg)

Painel de clientes de Google Ads da Solid Solutions: visão geral de todos os clientes,
alertas automáticos e relatório mensal com link de leitura. O desenho aprovado está em
[`docs/desenho.md`](docs/desenho.md).

## Rodar no computador

Precisa do Node.js 20 ou mais novo.

```bash
npm install
npm run demo     # cria 6 clientes de exemplo e o usuário de teste
npm run dev      # abre em http://localhost:3000
```

Login de teste: `demo@painel.local` / `painel-demo-123`.

Sem configurar nada, o painel usa um Postgres embutido gravado em `.data/`.
Pare o `npm run dev` antes de rodar `npm run demo` ou `npm run usuario`: os dois
não podem abrir o banco local ao mesmo tempo.

Para apagar os exemplos: `npm run demo -- limpar`.
Para criar o seu usuário (ou trocar a senha):

```bash
npm run usuario -- voce@email.com "uma senha com 10+ caracteres" "Seu Nome"
```

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes (regras de alerta, CSV, envio de dados, login, relatório, separação por workspace) |
| `npm run typecheck` / `npm run lint` | Conferência de tipos e de estilo |
| `npm run build` | Build de produção |
| `npm run db:generate` | Gera uma migração depois de mudar `src/db/schema.ts` |
| `npm run db:migrate` | Aplica as migrações no Postgres de produção. **Rode antes de juntar na main** |
| `npm run plano -- email pro 2027-01-07` | Muda o plano de uma conta à mão (pago até a data; sem data = sem vencimento; `free` volta ao Grátis) |
| `npm run stripe:setup` | Cria na Stripe os produtos e preços dos planos (só os que faltam) |

## Publicar (Vercel + Supabase)

O script do Google Ads só consegue enviar dados para um endereço público, então o
painel precisa estar publicado para o envio diário funcionar.

1. Crie um projeto no Supabase e copie a *connection string* do Postgres
   (use a do pooler, modo "transaction").
2. No seu computador, aplique o banco e crie seu usuário apontando para o Supabase:
   ```bash
   DATABASE_URL="postgres://..." npm run db:migrate
   DATABASE_URL="postgres://..." npm run usuario -- voce@email.com "senha" "Nome"
   ```
   No Windows (PowerShell): `$env:DATABASE_URL="postgres://..."; npm run db:migrate`
3. Suba o projeto para o GitHub e importe na Vercel com estas variáveis:
   | Variável | Valor |
   |---|---|
   | `DATABASE_URL` | a connection string do Supabase |
   | `SESSION_SECRET` | um texto aleatório com 32+ caracteres |
   | `APP_URL` | o endereço público, ex.: `https://painel.seudominio.com.br` |
4. Abra o painel publicado, cadastre o cliente e copie o script da tela de configuração.

O caminho com Postgres de verdade foi testado aqui com um Postgres 16 local.
A publicação na Vercel e no Supabase em si ainda não foi feita.

## Planos e assinatura

Os planos, preços e limites ficam em `src/lib/plans.ts` (fonte única da página de venda, da tela Conta e das travas).

| | Grátis | Pro (R$ 59/mês) | Studio (R$ 129/mês) |
|---|---|---|---|
| Clientes ativos | 1 | 10 | 40 |
| Relatório | mensal, com o selo do Painel Solid | mensal e de 30 dias, com logo, nome e cor próprios | igual ao Pro |
| Histórico | 90 dias | tudo | tudo |
| Bloqueio do link por falta de pagamento | não | sim | sim |
| Termos de pesquisa, palavras-chave e medição | não | sim | sim |

- Conta nova ganha 14 dias do Pro (`trial_ends_at`). Depois, cai no Grátis sem apagar nada.
- Ao passar do limite (por exemplo, depois de cair para o Grátis), os clientes continuam guardados e visíveis;
  só não dá para cadastrar nem reativar clientes até arquivar ou mudar de plano.
- **Cobrança pela Stripe** (`src/lib/billing.ts`): "Assinar" abre o pagamento da Stripe; quem já assina vai para o
  portal da Stripe (trocar de plano, atualizar cartão, faturas, cancelar). O webhook `/api/stripe/webhook` grava o plano
  e o vencimento (fim do período pago). Pagamento atrasado vale até o início do período não pago; o plano tem 3 dias de
  tolerância depois do vencimento. Sem `STRIPE_SECRET_KEY`, o botão usa os links manuais abaixo e o plano é liberado com
  `npm run plano -- email@cliente.com pro AAAA-MM-DD`.
- As contas que já existiam antes dos planos ficam no Studio, sem vencimento, com a marca Solid Solutions (migração 0006).

| Variável | Para que serve |
|---|---|
| `STRIPE_SECRET_KEY` | chave secreta da Stripe (`sk_test_...` para testar, `sk_live_...` em produção) |
| `STRIPE_WEBHOOK_SECRET` | segredo do webhook (`whsec_...`), mostrado ao cadastrar o endereço na Stripe |
| `SIGNUP_OPEN` | `true` abre o cadastro para qualquer pessoa. Sem ela, o cadastro pede o código de `SIGNUP_INVITE_CODE` |
| `CHECKOUT_URL_PRO`, `CHECKOUT_URL_STUDIO` | links de pagamento (https) dos botões "Assinar" |
| `SALES_CONTACT_URL` | contato de vendas (https, por exemplo um link do WhatsApp), usado quando não há link de pagamento |

### Um clique, um pagamento (idempotência)

- Botões de ação usam `SubmitButton`: travam no primeiro clique e mostram o andamento.
- Cada formulário que cria ou cobra leva um código único (`requestId`). No servidor, `claimOnce`
  (`src/lib/idempotency.ts`, tabela `idempotency_keys`) deixa só o primeiro pedido executar; os repetidos recebem o
  resultado do primeiro. Vale para assinar, cadastrar cliente, gerar chave, gerar link e registrar mês pago.
- No checkout: chave de idempotência na Stripe, reaproveitamento do pagamento aberto do mesmo plano, expiração dos de
  outro plano e, se já existe assinatura na Stripe (mesmo antes do aviso chegar), o botão leva ao portal em vez de cobrar de novo.
- O webhook sincroniza a partir da versão atual da assinatura: aviso repetido ou fora de ordem dá o mesmo resultado.

### Ligar a Stripe

1. Na Stripe, copie a chave secreta (comece pelo modo de teste) para `STRIPE_SECRET_KEY` no `.env.local` e na Vercel.
2. Rode `npm run stripe:setup`: cria os produtos e os preços mensais (R$ 59 e R$ 129) com as lookup keys
   `painel_pro_mensal` e `painel_studio_mensal`. Repita com a chave real antes de vender.
3. Em Desenvolvedores > Webhooks, cadastre `https://SEU-PAINEL/api/stripe/webhook` com os eventos
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` e
   `customer.subscription.deleted`. Copie o segredo para `STRIPE_WEBHOOK_SECRET`.
4. Em Configurações > Portal do cliente, salve a configuração do portal e libere troca entre os dois preços e cancelamento.

A página de venda fica em `/site` e aparece em `/` para quem não está logado (`src/proxy.ts`).

## E-mails

Enviados pelo [Resend](https://resend.com) (`src/lib/email/`). Sem `RESEND_API_KEY`, no computador local os e-mails
são gravados em `.data/emails/` para conferência; na Vercel sem a chave, não saem (e o log avisa).

| E-mail | Quando | Só uma vez? |
|---|---|---|
| Boas-vindas com confirmação de e-mail | no cadastro (e pelo "Reenviar o link" do aviso no topo) | no máximo um por minuto |
| Redefinir a senha | em "Esqueci a senha" | link vale 1 hora e uma vez; no máximo 1 por minuto e 3 por hora por e-mail |
| Teste do Pro acabando | 3 dias antes do fim do teste, se não assinou | sim (`email_log`) |
| Teste do Pro encerrado | no dia seguinte ao fim, se não assinou | sim |
| Cobrança recusada | quando a assinatura fica `past_due` | um por período da assinatura |

- Trocar a senha encerra as sessões abertas em outros aparelhos.
- Os avisos de teste saem pela rotina diária `/api/cron/emails` (Vercel Cron, 9h de Brasília, em `vercel.json`),
  protegida por `CRON_SECRET`.

| Variável | Para que serve |
|---|---|
| `RESEND_API_KEY` | chave do Resend |
| `EMAIL_FROM` | remetente, ex.: `Painel Solid <avisos@solidsolutionsdigital.com.br>` (domínio verificado no Resend) |
| `CRON_SECRET` | segredo da rotina diária (a Vercel envia sozinha no cabeçalho) |
| `APP_URL` | endereço público do painel, usado nos links dos e-mails |

## Como os dados entram

- **Script (automático):** cada cliente tem uma chave. O script da tela de configuração
  roda todo dia na conta do cliente e faz `POST /api/ingest` com os últimos 30 dias.
  O período enviado substitui o que havia no banco, então reenviar nunca duplica.
- **CSV (manual):** na tela de configuração, para histórico antigo ou cliente sem script.

O script nunca foi executado numa conta real do Google Ads: ele foi testado com uma
imitação das funções do Google (`AdsApp`, `UrlFetchApp`). Confira a primeira execução
real nos registros do Google Ads.

## Onde fica cada coisa

```
src/db/schema.ts            tabelas (tudo com workspace_id)
src/lib/ingest.ts           validação e gravação dos envios
src/lib/csv.ts              leitura do CSV exportado do Google Ads
src/lib/alerts/             regras (evaluate.ts), limites (thresholds.ts), gravação (sync.ts)
src/lib/report.ts           relatório mensal e resumo em texto
src/lib/ads-script.ts       gerador do script do Google Ads
src/lib/auth/               senha, sessão e login
src/app/(app)/              telas do painel (exigem login)
src/app/r/[token]/          relatório público por link
src/app/api/ingest/         recebimento dos dados
tests/                      testes automatizados
```

Para deixar os alertas mais ou menos sensíveis, mude `src/lib/alerts/thresholds.ts`.

## Limites conhecidos desta versão

- Login com e-mail e senha; "Esqueci a senha" manda um link por e-mail (também dá para trocar pelo `npm run usuario`).
- O cadastro em `/cadastro` fica aberto com `SIGNUP_OPEN=true`; sem ela, pede o código de convite de `SIGNUP_INVITE_CODE`.
  Sem nenhuma das duas, o cadastro fica fechado (use `npm run usuario`). Cada conta tem área própria e vazia.
  Há limite de 5 cadastros por hora por endereço de rede. Não há confirmação de e-mail.
- Acesso do cliente ao link do relatório: em Configuração > Acesso do cliente dá para suspender na hora
  ou marcar "pago até" com dias de tolerância. Bloqueado (ou cliente arquivado), o link mostra só um aviso.
  A visão geral lista quem vence nos próximos 5 dias. Não há cobrança automática.
- Resultado no negócio: na tela do cliente você lança, por mês, contatos recebidos, contratos fechados e
  receita. O painel calcula custo por contato, por contrato, taxa de fechamento e retorno, e mostra isso no
  relatório mensal do cliente. A comparação entre conversões do Google e contatos recebidos fica só no painel.
- Dados extras do script (versão de novembro de 2026): termos de pesquisa, parcela de impressões (perdida por
  verba e por classificação), índice de qualidade das palavras-chave e ações de conversão. Aparecem na tela do
  cliente; o relatório do cliente ganha só duas frases simples (alcance e buscas que trouxeram contatos).
  Clientes com o script antigo continuam funcionando; para ver os dados extras, cole o script novo.
  Alertas novos: nenhuma conversão principal ativa, e campanha perdendo 20% ou mais das buscas por verba.
- Demonstração pública em `/demo`: relatório de exemplo com dados fictícios, gerados na hora (sem banco).
  Pode ser aberta por qualquer pessoa e incorporada em outro site com
  `<iframe src="https://painel-solid.vercel.app/demo" width="100%" height="900" style="border:0"></iframe>`.
  O botão "Quero acompanhar meus anúncios assim" só aparece se a variável `DEMO_CTA_URL` (https) estiver definida.
- Os alertas aparecem no painel; não há aviso por e-mail ou WhatsApp.
- O alerta "script parou" é reavaliado quando alguém abre o painel.
- Só tema claro.
- Quem tem o link do relatório vê todos os meses daquele cliente.

## Verificações automáticas

- **Trava de migração na publicação** (`scripts/check-migrations.mjs`, roda no `npm run build`): no build de produção
  da Vercel, confere se o banco já tem todas as migrações de `drizzle/`. Se faltar alguma, o build falha com a lista do
  que falta e a versão no ar continua no ar. Fluxo: `npm run db:migrate` no banco de produção, depois junte na main.
  Previews, CI e computador local não são afetados. Emergência: `SKIP_MIGRATION_CHECK=1` na Vercel pula a trava.

- **A cada push e pull request** (`.github/workflows/ci.yml`): tipos, lint, testes e build. Se algo falhar,
  o commit fica com um X vermelho no GitHub; não junte na `main` enquanto estiver vermelho.
- **Depois de cada publicação em produção** (`.github/workflows/smoke.yml`): testa o site publicado
  (banco respondendo a consultas simultâneas em `/api/health`, login, demonstração, links e envio do script).
  Para rodar à mão: `npm run smoke -- https://painel-solid.vercel.app`.
- `tests/production-db.test.ts` reproduz o defeito que derrubou o painel em 17/11/2026: o pooler do Supabase
  (porta 6543) trava quando recebe consultas encavaladas. As opções `PRODUCTION_DB_OPTIONS` em `src/db/index.ts`
  (`max_pipeline: 1` e `query_timeout`) evitam isso; o teste falha se alguém tirar.
