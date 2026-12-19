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
  feitos: string[]
}

export interface Obra {
  nome: string
  resumo: string
  url?: string
  inicio: string
  fim?: string
  tecnologias: string[]
  feitos: string[]
  /** Um número de destaque, mostrado grande (como as estatísticas de corrida no site do Lando). */
  destaque?: { valor: string; legenda: string }
}

export const sobre = {
  titulo: 'Engenheiro de software que entrega de ponta a ponta.',
  texto: [
    'Sou estudante de Engenharia de Software no iCEV, em Teresina (PI), e trabalho como desenvolvedor full stack. Gosto de pegar um problema real, seja uma receita médica que precisa de assinatura digital ou uma frota que precisa de rota, e levar até produção.',
    'Meu foco é arquitetura que aguenta mudança: padrões de projeto, SOLID, testes e code review. Foi esse o tema do meu TCC, publicado como artigo.',
  ],
  numeros: [
    { valor: '600+', legenda: 'usuários no Hypi' },
    { valor: '83%', legenda: 'menos trabalho manual na Rede Cacique' },
    { valor: '-75%', legenda: 'linhas alteradas ao trocar de provedor de IA' },
  ],
}

export const stack: { grupo: string; itens: string[] }[] = [
  { grupo: 'Linguagens', itens: ['Java', 'TypeScript', 'JavaScript', 'Python', 'SQL', 'HTML/CSS'] },
  {
    grupo: 'Frameworks',
    itens: ['Spring Boot', 'Angular', 'React', 'React Native/Expo', 'Next.js', 'Flutter', 'Flask', 'Pandas', 'Tailwind CSS'],
  },
  {
    grupo: 'Dados e Infra',
    itens: ['PostgreSQL', 'MySQL', 'Oracle', 'Supabase', 'AWS', 'Docker', 'Docker Compose', 'Git', 'GitHub', 'Vercel'],
  },
  { grupo: 'IA e Integrações', itens: ['OpenAI API', 'Whisper', 'Gemini API', 'Groq', 'APIs REST', 'ICP-Brasil'] },
  { grupo: 'Engenharia', itens: ['Adapter', 'Strategy', 'SOLID', 'Testes automatizados', 'Code Review'] },
]

export const experiencias: Marco[] = [
  {
    tipo: 'experiencia',
    lugar: 'Medsafe',
    papel: 'Estagiário de Desenvolvimento Full Stack',
    inicio: 'Jul. 2026',
    cidade: 'Teresina, PI',
    tecnologias: ['Spring Boot', 'Angular', 'React', 'React Native', 'MySQL'],
    feitos: [
      'Integrei assinatura digital ICP-Brasil em nuvem a prescrições e atestados, eliminando assinaturas manuais.',
      'Integrei a API SNCR da Anvisa, automatizando o controle de receitas controladas.',
      'Desenvolvi chatbots com a API da OpenAI para atendimento, agendamento e suporte.',
      'Integrei o Whisper para transcrever consultas médicas em áudio direto no sistema.',
      'Liderei um projeto interno desde o início e o conteinerizei com Docker Compose (API, frontend e MySQL).',
    ],
  },
  {
    tipo: 'experiencia',
    lugar: 'Rede Cacique',
    papel: 'Estagiário de Dados · Desenvolvimento e Integração',
    inicio: 'Out. 2025',
    fim: 'Jul. 2026',
    cidade: 'Teresina, PI',
    tecnologias: ['TypeScript', 'Supabase', 'PostgreSQL', 'Oracle', 'Python', 'Flask', 'Pandas'],
    feitos: [
      'Desenvolvi o backend do ERP interno de logística para rotas e frotas.',
      'Integrei APIs externas (Telegram, Autotrac, Sigic), reduzindo em 83% o trabalho manual operacional.',
      'Criei rotinas ETL em Python que eliminaram um processo manual de 2 horas diárias.',
    ],
  },
]

export const obras: Obra[] = [
  {
    nome: 'Hypi',
    resumo: 'SaaS de ingressos em produção, com clientes ativos.',
    url: 'https://www.hypi.com.br/',
    inicio: 'Jul. 2026',
    tecnologias: ['Next.js', 'React Native/Expo', 'Supabase', 'TypeScript', 'Zod'],
    feitos: [
      'Checkout com Mercado Pago, ingressos em QR Code e dashboards.',
      'Arquitetura por domínio com Server Actions, RLS e Zod.',
      'App mobile em desenvolvimento para as lojas.',
    ],
    destaque: { valor: '600+', legenda: 'usuários cadastrados' },
  },
  {
    nome: 'AgroTrace',
    resumo: 'Plataforma agrícola que cruza imagens de satélite e clima por propriedade.',
    inicio: 'Out. 2024',
    fim: 'Mai. 2026',
    tecnologias: ['React', 'Tailwind', 'Sentinel Hub', 'Gemini API', 'Firebase', 'Vercel'],
    feitos: [
      'Índices espectrais (NDVI, NDWI) calculados por propriedade.',
      'Recomendações agronômicas geradas com IA (Gemini API).',
    ],
    destaque: { valor: 'NDVI', legenda: 'saúde da lavoura vista do espaço' },
  },
]

export const formacao: Marco[] = [
  {
    tipo: 'formacao',
    lugar: 'iCEV · Instituto de Ensino Superior',
    papel: 'Bacharelado em Engenharia de Software (8º período)',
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
