# Termos e privacidade: registro

> Minutas para revisão jurídica. **Não são aconselhamento jurídico.** O texto que vai ao ar fica em
> `src/content/legal.ts`; enquanto `LEGAL_REVIEWED = false`, as páginas mostram "Minuta em revisão".

## Versões

| Documento | Versão | Data | Revisado por advogado | O que mudou |
|---|---|---|---|---|
| Termos de uso | 2026-12-08 | 08/12/2026 | pendente | primeira versão |
| Política de privacidade | 2026-12-08 | 08/12/2026 | pendente | primeira versão |

O cadastro grava em `users.terms_version` e `users.terms_accepted_at` qual versão cada pessoa aceitou.
Ao mudar o texto de forma relevante: suba `LEGAL_VERSION`, atualize `LEGAL_UPDATED` e esta tabela, e avise os assinantes.

## O que foi assumido (conferir)

- Os documentos descrevem o sistema como ele é hoje: dados da conta, assinatura pela Stripe (cartão não passa pelo
  painel), números do Google Ads dos clientes, IP e e-mail em tentativas de acesso, registro de e-mails enviados.
- Fornecedores: Vercel (hospedagem), Supabase (banco, servidores em São Paulo), Stripe (pagamentos), Resend (e-mails), Google (origem dos dados).
- Cookies: `ps_session` (30 dias), `ps_theme` (1 ano), `ps_key_…` (10 minutos). Sem cookies de análise ou publicidade.
- Para os dados dos clientes dos assinantes, o assinante decide o que enviar; o painel trata em nome dele.
- Exclusão de conta é feita por pedido no e-mail de contato (não há botão de excluir conta no painel).
- Contato: solidsolutionsdigital@gmail.com.

## ⚠️ Confirmar com advogado/contador antes de cobrar clientes reais

Cada item aparece no texto como `[A CONFIRMAR: ...]`.

1. Razão social, CNPJ, endereço e cidade do foro.
2. Encarregado pelo tratamento de dados (DPO): se haverá e qual o canal.
3. Enquadramento como controlador e operador para cada tipo de dado (conta do assinante x dados dos clientes dele).
4. Base legal da LGPD para cada finalidade.
5. Mecanismo legal da transferência internacional de dados (Vercel, Stripe, Resend).
6. Necessidade de aviso ou de gestão de cookies.
7. Prazos de guarda exigidos por lei, prazo de exclusão depois do pedido e prazo de resposta aos pedidos do titular.
8. Prazo e forma de comunicar incidentes de segurança.
9. Antecedência mínima para avisar mudanças de preço, dos termos e da política.
10. Reembolso e direito de arrependimento na contratação pela internet (assinatura mensal com teste grátis).
11. Cláusula de limitação de responsabilidade.
12. Foro, considerando os direitos do consumidor.
13. Contador: emissão de nota fiscal das assinaturas e regime tributário.

## Checklist de publicação

- [x] Link no rodapé da página de venda, nas telas de entrar e criar conta, e no painel
- [x] Caixa de aceite no cadastro, obrigatória e **não** marcada de saída (confirmar com advogado se a forma atende)
- [x] Páginas com endereço direto para enviar por WhatsApp ou e-mail: `/termos` e `/privacidade`
- [x] Data da última atualização visível no topo
- [ ] E-mail de contato monitorado de verdade para pedidos de titular de dados
- [ ] Revisão jurídica feita e `LEGAL_REVIEWED = true`
- [ ] Contas criadas antes do aceite (as da casa): decidir se precisam aceitar no próximo acesso
