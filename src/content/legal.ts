/**
 * Termos de uso e política de privacidade do Painel Solid.
 *
 * MINUTA para revisão jurídica: não é aconselhamento jurídico. Enquanto LEGAL_REVIEWED for false,
 * as páginas mostram um aviso de minuta. Os trechos entre [A CONFIRMAR: ...] dependem de advogado ou
 * contador e precisam ser trocados antes de cobrar de clientes reais. Registro e pendências: docs/legal/registro.md.
 *
 * O texto descreve o que o sistema faz de verdade (dados, fornecedores, cookies, prazos do código).
 * Mudou algo no produto (novo fornecedor, novo dado, nova cobrança)? Atualize aqui e suba a versão.
 */

/** Versão dos documentos. O cadastro guarda qual versão a pessoa aceitou. */
export const LEGAL_VERSION = "2026-12-08";
/** Data por extenso mostrada no topo dos documentos. */
export const LEGAL_UPDATED = "8 de dezembro de 2026";
/** Passa a true depois da revisão por advogado (e com os dados da empresa preenchidos). */
export const LEGAL_REVIEWED = false;

export const COMPANY = {
  product: "Painel Solid",
  brand: "Solid Solutions",
  legalName: "[A CONFIRMAR: razão social]",
  cnpj: "[A CONFIRMAR: CNPJ]",
  address: "[A CONFIRMAR: endereço]",
  email: "solidsolutionsdigital@gmail.com",
  forumCity: "[A CONFIRMAR: cidade do foro]",
};

export type Block = string | { list: string[] } | { table: [string, string, string][]; head: [string, string, string] };
export type Section = { title: string; body: Block[] };
export type LegalDoc = { title: string; intro: string; sections: Section[] };

const C = COMPANY;

export const PRIVACY: LegalDoc = {
  title: "Política de privacidade",
  intro: `Esta política explica quais dados o ${C.product} coleta, para que usa, com quem compartilha e como você exerce os seus direitos. Ela foi escrita para ser lida, sem juridiquês sempre que possível.`,
  sections: [
    {
      title: "1. Quem somos",
      body: [
        `O ${C.product} é um serviço da ${C.brand}, operado por ${C.legalName}, inscrita no CNPJ ${C.cnpj}, com endereço em ${C.address}.`,
        `Contato para assuntos de privacidade e dados pessoais: ${C.email}. [A CONFIRMAR: indicar o encarregado pelo tratamento de dados (DPO), se houver, e o canal dele.]`,
      ],
    },
    {
      title: "2. A quem esta política se aplica",
      body: [
        {
          list: [
            "Assinantes: freelancers, gestores e agências que criam uma conta no painel.",
            "Clientes dos assinantes: as empresas cujas contas do Google Ads o assinante conecta ao painel.",
            "Quem abre um link de relatório enviado por um assinante.",
            "Visitantes da página de apresentação do painel.",
          ],
        },
        "Os dados dos clientes dos assinantes são enviados ao painel pelo próprio assinante, que decide o que conectar e para que usar. Nesses casos, tratamos os dados em nome do assinante, para prestar o serviço que ele contratou. [A CONFIRMAR: enquadramento como controlador e operador para cada tipo de dado.]",
      ],
    },
    {
      title: "3. Quais dados coletamos",
      body: [
        {
          table: [
            ["Conta do assinante", "Nome, e-mail, nome da agência ou do trabalho, senha (guardada só em forma cifrada, nunca em texto) e a marca do relatório (nome, cor e logo).", "Você, no cadastro e na tela Conta"],
            ["Assinatura", "Plano, situação da assinatura, data de vencimento e os códigos de cliente e de assinatura na Stripe. Os dados do cartão são digitados na página da Stripe e não passam pelo painel nem ficam guardados nele.", "Você e a Stripe"],
            ["Clientes do assinante", "Nome do cliente, verba, meta de custo, código da conta do Google Ads, números diários das campanhas (impressões, cliques, custo, conversões), termos de pesquisa, palavras-chave, ações de conversão, resultados lançados (contatos, contratos, receita) e datas de pagamento do cliente.", "O script instalado pelo assinante no Google Ads, arquivos CSV e o assinante"],
            ["Segurança", "E-mail e endereço IP usados em tentativas de entrar, em cadastros e em pedidos de troca de senha, para limitar abusos.", "Automático"],
            ["E-mails enviados", "Registro de quais avisos automáticos foram enviados (por exemplo, fim do teste), para não repetir.", "Automático"],
            ["Registros técnicos", "Endereço IP, data, hora e página acessada, mantidos pela hospedagem para funcionamento e segurança.", "Automático (hospedagem)"],
          ],
          head: ["Tipo", "Dados", "Origem"],
        },
        "Não coletamos dados sensíveis (como saúde, religião ou biometria) e não usamos ferramentas de análise de navegação nem de publicidade.",
      ],
    },
    {
      title: "4. Para que usamos",
      body: [
        {
          list: [
            "Prestar o serviço: mostrar o painel, gerar os relatórios e os alertas.",
            "Cobrar a assinatura e liberar o plano contratado.",
            "Enviar e-mails da conta: confirmação de e-mail, troca de senha, fim do teste e problemas na cobrança.",
            "Manter a segurança: limitar tentativas de acesso e impedir abusos.",
            "Cumprir obrigações legais e regulatórias.",
          ],
        },
        "Não vendemos dados pessoais, não os usamos para publicidade e não enviamos e-mails de marketing.",
        "[A CONFIRMAR: base legal da LGPD para cada finalidade acima.]",
      ],
    },
    {
      title: "5. Com quem compartilhamos",
      body: [
        "Usamos fornecedores que tratam dados em nosso nome, só para fazer o serviço funcionar:",
        {
          list: [
            "Vercel: hospedagem do painel.",
            "Supabase: banco de dados, com servidores em São Paulo.",
            "Stripe: pagamentos e assinaturas.",
            "Resend: envio dos e-mails da conta.",
            "Google: os números vêm da conta do Google Ads, por meio do script que o assinante instala nela.",
          ],
        },
        "Alguns desses fornecedores podem tratar dados fora do Brasil. [A CONFIRMAR: mecanismo legal da transferência internacional de dados para cada fornecedor.]",
        "Quem tem o link de relatório de um cliente vê o relatório daquele cliente. O assinante decide para quem envia o link e pode gerar um novo a qualquer momento, o que desativa o anterior.",
        "Também podemos compartilhar dados quando a lei ou uma ordem de autoridade competente exigir.",
      ],
    },
    {
      title: "6. Cookies",
      body: [
        {
          table: [
            ["ps_session", "Mantém você conectado ao painel. Necessário para o serviço funcionar.", "30 dias"],
            ["ps_theme", "Lembra se você escolheu o tema claro ou escuro.", "1 ano"],
            ["ps_key_…", "Mostra uma única vez a chave nova de envio de um cliente.", "10 minutos"],
          ],
          head: ["Cookie", "Para que serve", "Duração"],
        },
        "Não usamos cookies de publicidade nem de análise de navegação. A página de pagamento da Stripe usa cookies próprios, descritos na política da Stripe. [A CONFIRMAR: necessidade de aviso ou de gestão de cookies.]",
      ],
    },
    {
      title: "7. Por quanto tempo guardamos",
      body: [
        {
          list: [
            "Dados da conta e dos clientes: enquanto a conta existir. Ao cancelar a assinatura, a conta volta para o plano Grátis e os dados continuam guardados, para você poder voltar, até que você peça a exclusão.",
            "Registros de tentativas de acesso: por pouco tempo, só para segurança.",
            "Links enviados por e-mail: o de troca de senha vence em 1 hora; o de confirmação de e-mail, em 7 dias.",
            "Registros de pedidos repetidos (proteção contra clique duplo): 2 dias.",
          ],
        },
        "[A CONFIRMAR: prazos mínimos de guarda exigidos por lei, por exemplo fiscais e de registros de acesso, e o prazo de exclusão depois do pedido.]",
      ],
    },
    {
      title: "8. Como protegemos",
      body: [
        "Senhas e chaves de envio são guardadas só em forma cifrada; a conexão é criptografada (HTTPS); os links de relatório usam códigos aleatórios difíceis de adivinhar; cada conta só acessa os próprios dados; e há limite de tentativas para entrar e para pedir troca de senha.",
        "Nenhum sistema é totalmente imune a falhas. Se houver um incidente de segurança que possa causar risco ou dano relevante, avisaremos os afetados e a autoridade competente conforme a lei. [A CONFIRMAR: prazo e forma da comunicação.]",
      ],
    },
    {
      title: "9. Os seus direitos",
      body: [
        "Você pode pedir: confirmação de que tratamos os seus dados, acesso a eles, correção de dados incompletos ou errados, exclusão, portabilidade, informação sobre com quem compartilhamos e revisão de decisões tomadas só de forma automática.",
        `Nome, marca e dados dos clientes podem ser corrigidos no próprio painel. Para os outros pedidos, escreva para ${C.email} a partir do e-mail da sua conta. [A CONFIRMAR: prazo de resposta.]`,
        "Se você é cliente de um assinante, faça o pedido primeiro ao profissional que cuida dos seus anúncios; nós o ajudamos a atender.",
        "Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).",
      ],
    },
    {
      title: "10. Menores de idade",
      body: ["O painel é feito para profissionais e não se destina a menores de 18 anos."],
    },
    {
      title: "11. Mudanças nesta política",
      body: [
        "Quando esta política mudar de forma relevante, avisaremos pelo e-mail da conta e no painel antes de a mudança valer. A data da última atualização fica no topo desta página. [A CONFIRMAR: antecedência do aviso.]",
      ],
    },
  ],
};

export const TERMS: LegalDoc = {
  title: "Termos de uso",
  intro: `Estes termos são as regras de uso do ${C.product}. Ao criar uma conta, você declara que leu e concorda com eles e com a Política de privacidade.`,
  sections: [
    {
      title: "1. Quem oferece o serviço",
      body: [`O ${C.product} é oferecido pela ${C.brand}, operada por ${C.legalName}, CNPJ ${C.cnpj}, ${C.address}. Contato: ${C.email}.`],
    },
    {
      title: "2. O que é o serviço",
      body: [
        "O painel reúne os números do Google Ads dos clientes do assinante, gera alertas e relatórios em linguagem simples, enviados por link ou PDF.",
        "Os dados chegam por um script que o assinante instala na conta do Google Ads de cada cliente, ou por arquivos CSV. O script só lê dados: não altera campanhas, lances, orçamentos nem anúncios.",
        "O painel não é afiliado ao Google nem endossado por ele. Google Ads é marca do Google.",
      ],
    },
    {
      title: "3. A sua conta",
      body: [
        {
          list: [
            "Para criar uma conta é preciso ter 18 anos ou mais e informar dados verdadeiros.",
            "Você é responsável por guardar a sua senha e pelo que é feito com a sua conta.",
            "Se suspeitar de uso indevido, troque a senha (o que encerra as sessões abertas em outros aparelhos) e avise-nos.",
          ],
        },
      ],
    },
    {
      title: "4. Planos, teste e cobrança",
      body: [
        {
          list: [
            "Os planos, preços e limites estão na página de planos e na tela Conta do painel.",
            "Toda conta nova começa com 14 dias do plano Pro, sem pedir cartão. Depois, passa para o plano Grátis, a não ser que você assine.",
            "Os planos pagos são mensais e cobrados no cartão pela Stripe. A assinatura é renovada automaticamente a cada mês até você cancelar.",
            "Você pode trocar de plano, atualizar o cartão ou cancelar a qualquer momento em Conta, no botão Gerenciar assinatura. Ao cancelar, o plano continua valendo até o fim do período já pago e depois a conta volta para o Grátis.",
            "Se uma cobrança não for aprovada, avisamos por e-mail. Sem o pagamento, a conta volta para o Grátis, sem apagar dados.",
            "Mudanças de preço serão avisadas com antecedência e valem a partir da cobrança seguinte. [A CONFIRMAR: antecedência mínima.]",
          ],
        },
        "[A CONFIRMAR: regras de reembolso e de direito de arrependimento na contratação pela internet.]",
        "[A CONFIRMAR: emissão de nota fiscal e regime tributário, com o contador.]",
      ],
    },
    {
      title: "5. Limites dos planos",
      body: [
        "Cada plano tem um número máximo de clientes ativos e libera recursos próprios. Se a conta passar do limite (por exemplo, ao voltar para o Grátis), nada é apagado: os clientes continuam guardados, mas não é possível cadastrar nem reativar clientes até arquivar alguns ou mudar de plano.",
      ],
    },
    {
      title: "6. Responsabilidades do assinante",
      body: [
        {
          list: [
            "Ter autorização dos seus clientes para acessar as contas do Google Ads deles e para tratar os dados que envia ao painel, cumprindo a Lei Geral de Proteção de Dados perante eles.",
            "Conferir as informações que lança no painel, como verbas, metas e resultados do negócio.",
            "Enviar os links de relatório só para quem deve vê-los e gerar um link novo se um deles vazar.",
            "Manter o script instalado e funcionando para que os dados continuem chegando.",
            "Usar a marca e o logo próprios no relatório só se tiver direito sobre eles.",
          ],
        },
      ],
    },
    {
      title: "7. Uso proibido",
      body: [
        {
          list: [
            "Usar o painel para qualquer finalidade ilegal.",
            "Tentar acessar dados de outras contas ou contornar limites e travas de segurança.",
            "Sobrecarregar, atacar ou tentar derrubar o serviço.",
            "Revender ou compartilhar o acesso à conta com terceiros sem autorização.",
            "Enviar conteúdo ilícito ou que viole direitos de terceiros, como logos de outras empresas.",
          ],
        },
        "Em caso de violação, podemos suspender ou encerrar a conta, avisando sempre que possível.",
      ],
    },
    {
      title: "8. Propriedade intelectual",
      body: [
        `O software, o visual e a marca ${C.product} pertencem à ${C.brand}. A assinatura dá a você o direito de usar o serviço, não de copiá-lo ou revendê-lo.`,
        "Os dados que você envia e a sua marca continuam seus. Você nos autoriza a usá-los só para prestar o serviço, por exemplo para mostrar o seu logo nos relatórios dos seus clientes.",
      ],
    },
    {
      title: "9. Disponibilidade e precisão",
      body: [
        "Trabalhamos para manter o painel no ar, mas não garantimos funcionamento sem interrupções, por exemplo durante manutenções ou falhas de fornecedores.",
        "Os números vêm do Google Ads e podem mudar depois, porque o Google corrige conversões com atraso. Os relatórios e alertas são informativos e não substituem o acompanhamento do profissional.",
      ],
    },
    {
      title: "10. Limitação de responsabilidade",
      body: [
        "[A CONFIRMAR: cláusula de limitação de responsabilidade, a ser redigida e validada por advogado, considerando o Código de Defesa do Consumidor.]",
      ],
    },
    {
      title: "11. Encerramento da conta",
      body: [
        `Você pode encerrar a conta a qualquer momento pedindo a exclusão para ${C.email}, a partir do e-mail da conta. Antes, cancele a assinatura em Gerenciar assinatura.`,
        "Depois do pedido, os dados são apagados, exceto o que a lei mandar guardar. [A CONFIRMAR: prazo de exclusão.]",
      ],
    },
    {
      title: "12. Mudanças nestes termos",
      body: [
        "Quando estes termos mudarem de forma relevante, avisaremos pelo e-mail da conta e no painel antes de a mudança valer. Se você não concordar, pode cancelar a assinatura e encerrar a conta. [A CONFIRMAR: antecedência do aviso.]",
      ],
    },
    {
      title: "13. Lei aplicável e foro",
      body: [`Estes termos seguem a legislação brasileira. Fica eleito o foro da comarca de ${C.forumCity}. [A CONFIRMAR: foro, considerando os direitos do consumidor.]`],
    },
  ],
};
