/**
 * O conteúdo do portfólio, tirado do currículo. Fica separado dos componentes de propósito: os Capítulos só sabem
 * DESENHAR; o que eles desenham mora aqui. Atualizar o currículo = mexer só neste arquivo.
 *
 * Os tipos seguem o GLOSSARY.md: um Marco é um período da Trajetória, do tipo Experiência ou Formação; uma Obra é um
 * projeto construído pelo autor.
 */

export interface Marco {
  tipo: 'experiencia' | 'formacao'
  lugar: string
  papel: string
  inicio: string
  /** Sem fim = ainda em andamento. */
  fim?: string
  cidade?: string
  tecnologias?: string[]
  /** Uma frase que resume o papel: quem lê só ela já entende o que foi feito ali. */
  resumo?: string
  /** Os resultados em número, em destaque ao lado (valor grande, legenda pequena). */
  numeros?: { valor: string; legenda: string }[]
  /** Cada feito como "Título: detalhe." O título aparece em destaque, o detalhe mais apagado. */
  feitos: string[]
}

export interface Obra {
  nome: string
  /** O que o projeto é, em poucas palavras (aparece no rótulo do card). */
  tipo: string
  resumo: string
  url?: string
  inicio: string
  fim?: string
  tecnologias: string[]
  feitos: string[]
  /** Um número de destaque, mostrado grande (como as estatísticas de corrida no site do Lando). */
  destaque?: { valor: string; legenda: string }
}

/** Um número para um mostrador com ponteiro (medidor.tsx): o texto mostrado (valor), a legenda e a escala (de `min`
 *  a `max`, com o ponteiro parando em `alvo`). A escala pode ser decrescente (min 0, max -100). */
export interface Instrumento {
  valor: string
  legenda: string
  escala: { min: number; max: number; alvo: number }
}

/** Uma área de atuação, no Sobre: o título e o que eu faço nela. As ferramentas em detalhe ficam na Stack. */
export interface Area {
  titulo: string
  texto: string
  /** Qual desenho acompanha a área (desenhos.tsx). */
  desenho: 'carroceria' | 'motor' | 'visao' | 'roda'
}

export const sobre = {
  /** A declaração do topo: quem eu sou e o que eu entrego. */
  frase:
    'Desenvolvedor full stack e engenheiro de IA, construo sistemas completos, do banco de dados ao deploy. Integro e treino modelos de IA dentro de sistemas, transformando inteligência artificial em funcionalidades úteis. Sempre busco construir software sólido e bem estruturado.',
  /** A ficha do perfil, ao lado da foto. */
  perfil: [
    { rotulo: 'Função', valor: 'Full Stack & AI Engineer' },
    { rotulo: 'Base', valor: 'Teresina, PI' },
    { rotulo: 'Experiência', valor: '2+ anos' },
    { rotulo: 'Formação', valor: 'Eng. de Software, iCEV' },
  ],
  /** As áreas de atuação: o que eu faço, não com o quê (a Stack, logo depois, detalha as ferramentas) nem onde (os
   *  projetos e as experiências têm capítulos próprios). */
  areas: [
    {
      titulo: 'Front-end',
      texto: 'Desenvolvo interfaces web e aplicativos mobile responsivos, rápidos e acessíveis, principalmente com React, Next.js e React Native.',
      desenho: 'carroceria',
    },
    {
      titulo: 'Back-end e dados',
      texto: 'Projeto APIs REST, modelo bancos de dados relacionais e integro sistemas externos, com Java, Spring Boot e Python.',
      desenho: 'motor',
    },
    {
      titulo: 'IA aplicada',
      texto: 'Integro modelos de linguagem a produtos reais, como chatbots, transcrição de áudio e geração de conteúdo, atrás de uma camada própria que permite trocar de provedor sem reescrever o sistema.',
      desenho: 'visao',
    },
    {
      titulo: 'Engenharia',
      texto: 'Escrevo código pensado para manutenção: princípios SOLID, padrões de projeto, testes automatizados, code review e ambientes conteinerizados com Docker.',
      desenho: 'roda',
    },
  ] satisfies Area[],
}

/** Um grupo da Stack: o nome, uma chave curta, uma frase sobre o uso e as ferramentas. */
export interface GrupoDaStack {
  grupo: string
  chave: 'web' | 'backend' | 'mobile' | 'dados' | 'ia' | 'infra'
  uso: string
  itens: string[]
}

export const stack: GrupoDaStack[] = [
  {
    grupo: 'Web',
    chave: 'web',
    uso: 'Interfaces em TypeScript com React, Next.js e Angular, estilizadas com Tailwind CSS: responsivas, rápidas e acessíveis.',
    itens: ['TypeScript', 'JavaScript', 'HTML/CSS', 'React', 'Next.js', 'Angular', 'Tailwind CSS'],
  },
  {
    grupo: 'Back-end',
    chave: 'backend',
    uso: 'APIs REST em Java com Spring Boot e em Python com Flask, integrações com serviços externos como a ICP-Brasil e padrões como Adapter e Strategy para isolar dependências, com testes automatizados.',
    itens: ['Spring Boot', 'Java', 'Python', 'Flask', 'APIs REST', 'Adapter', 'Strategy', 'SOLID', 'Testes automatizados'],
  },
  {
    grupo: 'Mobile',
    chave: 'mobile',
    uso: 'Aplicativos para Android e iOS com React Native e Expo, e com Flutter.',
    itens: ['React Native/Expo', 'Flutter'],
  },
  {
    grupo: 'Dados',
    chave: 'dados',
    uso: 'Modelagem e consultas em bancos relacionais, Supabase com regras de acesso por linha e Pandas nas rotinas de ETL.',
    itens: ['PostgreSQL', 'SQL', 'MySQL', 'Oracle', 'Supabase', 'Pandas'],
  },
  {
    grupo: 'IA',
    chave: 'ia',
    uso: 'Modelos de linguagem e de transcrição integrados a produtos reais, com LangChain para orquestrar as chamadas e os fluxos.',
    itens: ['OpenAI API', 'Whisper', 'Gemini API', 'Groq', 'LangChain'],
  },
  {
    grupo: 'Infra',
    chave: 'infra',
    uso: 'Ambientes conteinerizados com Docker e Docker Compose, deploy na Vercel e na AWS, versionamento com Git e GitHub e code review nos pull requests.',
    itens: ['Docker', 'Docker Compose', 'AWS', 'Vercel', 'Git', 'GitHub', 'Code Review'],
  },
]

export const experiencias: Marco[] = [
  {
    tipo: 'experiencia',
    lugar: 'Medsafe',
    papel: 'Estagiário de Desenvolvimento Full Stack',
    inicio: 'Jul. 2026',
    cidade: 'Teresina, PI',
    tecnologias: [
      'Spring Boot',
      'Angular',
      'React',
      'React Native',
      'MySQL',
      'PostgreSQL',
      'LangChain',
      'Docker',
      'Docker Compose',
      'Git',
      'GitHub',
      'Code Review',
    ],
    resumo: 'Saúde digital: assinatura ICP-Brasil, integração com a Anvisa e IA no fluxo de prescrições e consultas.',
    numeros: [
      { valor: '4', legenda: 'integrações externas entregues' },
      { valor: '1', legenda: 'projeto interno liderado do zero' },
    ],
    feitos: [
      'Assinatura digital ICP-Brasil: integrei a assinatura em nuvem a prescrições e atestados, eliminando assinaturas manuais.',
      'Receitas controladas: integrei a API SNCR da Anvisa, automatizando o controle.',
      'Chatbots com IA: desenvolvi atendimento, agendamento e suporte com a API da OpenAI.',
      'Transcrição de consultas: integrei o Whisper para transcrever o áudio das consultas direto no sistema.',
      'Liderança técnica: liderei um projeto interno desde o início e o conteinerizei com Docker Compose (API, frontend e MySQL).',
    ],
  },
  {
    tipo: 'experiencia',
    lugar: 'Rede Cacique',
    papel: 'Estagiário de Dados · Desenvolvimento e Integração',
    inicio: 'Out. 2025',
    fim: 'Jul. 2026',
    cidade: 'Teresina, PI',
    tecnologias: [
      'TypeScript',
      'Supabase',
      'PostgreSQL',
      'Oracle',
      'Python',
      'Flask',
      'Pandas',
      'Docker',
      'Docker Compose',
      'Git',
      'GitHub',
    ],
    resumo: 'Logística: o backend do ERP de rotas e frotas e as integrações que tiraram trabalho manual da operação.',
    numeros: [
      { valor: '83%', legenda: 'menos trabalho manual na operação' },
      { valor: '2h', legenda: 'por dia de processo manual eliminado' },
    ],
    feitos: [
      'ERP de logística: desenvolvi o backend do sistema interno de rotas e frotas.',
      'Integrações externas: conectei Telegram, Autotrac e Sigic, reduzindo em 83% o trabalho manual operacional.',
      'Rotinas ETL: criei rotinas em Python que eliminaram um processo manual de 2 horas diárias.',
      'Dashboards e análise de dados: desenvolvi dashboards com os dados da empresa, transformando informações operacionais em indicadores visuais para acompanhamento.',
    ],
  },
]

export const obras: Obra[] = [
  {
    nome: 'Hypi',
    tipo: 'Plataforma de ingressos e eventos',
    resumo:
      'O evento de ponta a ponta: o organizador cria a página com a própria marca e vende os ingressos, a portaria valida o QR code na entrada e o participante ganha uma badge digital que só existe para quem esteve lá.',
    url: 'https://www.hypi.com.br/',
    inicio: 'Jul. 2026',
    tecnologias: [
      'Next.js',
      'React',
      'TypeScript',
      'Tailwind CSS',
      'React Native/Expo',
      'Supabase',
      'PostgreSQL',
      'Mercado Pago',
      'Zod',
      'Vitest',
      'Jest',
      'Vercel',
      'Docker',
      'Git',
      'GitHub',
    ],
    feitos: [
      'Pagamento direto na conta do organizador pelo Mercado Pago (OAuth e webhooks): Pix com confirmação automática, cartão e ingresso gratuito, com a taxa da plataforma separada na venda.',
      'Check-in pelo QR code no navegador ou na câmera do app. Validar e queimar o ingresso é uma só transação: o mesmo QR não entra duas vezes.',
      'Badges colecionáveis em três níveis (comum, especial e limitada), com efeito holográfico só em CSS, reunidas num passaporte público.',
      'Equipe com cinco papéis (dono, admin, produção, portaria e financeiro) e segurança no banco: RLS no PostgreSQL e validação com Zod no servidor.',
      'Métricas de venda, pico, conversão e presença exportadas em PDF, e app mobile em React Native com Expo.',
    ],
    destaque: { valor: '600+', legenda: 'usuários cadastrados' },
  },
  {
    nome: 'AgroTrace',
    tipo: 'Plataforma web de monitoramento agrícola',
    resumo:
      'Monitoramento agrícola por sensoriamento remoto: imagens de satélite, índices de vegetação e análises automatizadas para apoiar decisões em fazendas e talhões.',
    url: 'https://dronai-postgres.vercel.app/',
    inicio: 'Out. 2024',
    fim: 'Mai. 2026',
    tecnologias: [
      'Next.js',
      'React',
      'TypeScript',
      'Tailwind CSS',
      'Radix UI',
      'PostgreSQL',
      'JWT',
      'bcrypt',
      'Zod',
      'Sentinel Hub',
      'Gemini API',
      'Leaflet',
      'Vercel',
      'Docker',
      'Git',
      'GitHub',
    ],
    feitos: [
      'Análise por localização no mapa (Leaflet, OpenStreetMap e Nominatim): busca imagens Sentinel-2 no Sentinel Hub e calcula NDVI, NDRE, SAVI, EVI e índices de umidade.',
      'Dashboard com saúde da vegetação, estresse hídrico e anomalias, e a interpretação de cada análise gerada pelo Gemini.',
      'API em Next.js com autenticação JWT, senhas com bcrypt, rotas protegidas e validação com Zod.',
      'PostgreSQL com migrations versionadas: perfis gestor e operacional, fazendas, talhões com coordenadas em JSONB, histórico de análises e notificações.',
      'Relatório de cada análise exportado em PDF.',
    ],
    destaque: { valor: '5', legenda: 'índices espectrais por análise' },
  },
]

export const formacao: Marco[] = [
  {
    tipo: 'formacao',
    lugar: 'iCEV · Instituto de Ensino Superior',
    papel: 'Bacharelado em Engenharia de Software',
    inicio: 'Ago. 2023',
    fim: 'Jun. 2027',
    cidade: 'Teresina, PI',
    feitos: [],
  },
  {
    tipo: 'formacao',
    lugar: 'AWS Academy',
    papel: 'Cloud Security Builder',
    inicio: 'Fev. 2026',
    fim: 'Jun. 2026',
    feitos: [],
  },
  {
    tipo: 'formacao',
    lugar: 'AWS Academy',
    papel: 'Generative AI Foundations',
    inicio: 'Ago. 2025',
    fim: 'Out. 2025',
    feitos: [],
  },
  {
    tipo: 'formacao',
    lugar: 'AWS Academy',
    papel: 'Cloud Developing',
    inicio: 'Fev. 2025',
    fim: 'Jun. 2025',
    feitos: [],
  },
]

export const publicacao = {
  titulo:
    'Contenção de Mudanças de Provedor com o Padrão Adapter em Aplicações Web com Inteligência Artificial Generativa',
  /** As ferramentas do artigo que não estão escritas no título nem no resumo (o painel "Onde usei" lê as duas coisas). */
  tecnologias: ['Spring Boot', 'Git', 'GitHub'],
  /** O DOI: o endereço permanente do artigo (leva à página dele na revista, mesmo se a revista mudar de site). */
  url: 'https://doi.org/10.23900/2359-1552v15n13-11-2026',
  veiculo: 'Revista Políticas Públicas & Cidades (Qualis B1) · Nov. 2026',
  resumo:
    'Artigo do TCC: comparei arquiteturas acoplada e desacoplada (Adapter, inversão e injeção de dependência) com APIs do Gemini e do Groq. Mudanças fora do provedor caíram de 245 para 61 linhas, e o acoplamento (CBO) de 15–22 para 5–8.',
}

export const contato = {
  email: 'murilo.portela.dev@gmail.com',
  telefone: '(86) 99901-2844',
  /** Só dígitos, com o código do país (55): é o formato que o wa.me e o tel: esperam. */
  whatsapp: '5586999012844',
  mensagemWhatsapp: 'Olá, Carlos! Vi seu portfólio e quero conversar.',
  linkedin: 'https://www.linkedin.com/in/carlos-murilo-dev/',
  github: 'https://github.com/CmuriloDev',
}
