# Relatório por ciclo de 30 dias (aprovado em 01/12/2026)

## Para que serve

Mandar ao cliente um relatório por ciclo de 30 dias, para qualquer cliente, direto do painel.
O relatório mensal continua sendo o padrão.

## Objetivos

- Botão **Relatório de 30 dias** na página do cliente, abrindo o ciclo mais recente.
- O 1º ciclo começa no primeiro dia com dados do cliente; os seguintes, a cada 30 dias.
- Ciclo em andamento mostra os dados até ontem e diz quantos dos 30 dias já passaram.
- 1º ciclo sem comparação. Depois, compara com o anterior, na mesma quantidade de dias.
- Link `/r/<token>/ciclo/<n>`, com "Salvar em PDF" e o mesmo bloqueio de acesso do mensal.
- A verba mensal cadastrada é a referência do ciclo.
- Corrigir o link curto `/r/<token>`, que no dia 1º pula o mês passado.

## Fora desta versão

- Contatos recebidos, contratos e receita (hoje são lançados por mês).
- Data de início escolhida à mão. Importar histórico mais antigo muda as datas dos ciclos.
- Visão geral zerada no dia 1º.
- Publicação em produção: só depois da conferência do Morôni.

## Caminhos considerados

| Caminho | Troca |
|---|---|
| **Reaproveitar a tela do relatório com textos por período (escolhido)** | Um visual só para mês e ciclo |
| Tela separada para o ciclo | Duplica o visual; as duas se afastam com o tempo |
| Gerar PDF avulso a cada pedido | Não atende "botão no painel" |
