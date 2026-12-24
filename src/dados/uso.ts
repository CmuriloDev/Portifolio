import { experiencias, obras, publicacao } from './curriculo'

/**
 * Onde cada ferramenta da Stack foi usada: cruza o nome da ferramenta com as experiências e os projetos do currículo.
 * Uma ferramenta conta como usada num lugar se aparece na lista de tecnologias dele OU no texto dos feitos (vários
 * feitos citam ferramentas que não estão na lista, como "Whisper" ou "Docker Compose").
 *
 * Os nomes não são escritos igual em todo lugar ("React Native/Expo" na Stack, "React Native" na Medsafe; "OpenAI API"
 * na Stack, "API da OpenAI" no feito), então comparamos uma forma NORMALIZADA: minúsculas, só a parte antes da barra e
 * sem os sufixos genéricos " api" e " css".
 */

export interface Lugar {
  nome: string
  tipo: 'Experiência' | 'Projeto' | 'Publicação'
  tecnologias: string[]
  texto: string
}

export const lugares: Lugar[] = [
  ...experiencias.map((e) => ({
    nome: e.lugar,
    tipo: 'Experiência' as const,
    tecnologias: e.tecnologias ?? [],
    texto: e.feitos.join(' '),
  })),
  ...obras.map((o) => ({
    nome: o.nome,
    tipo: 'Projeto' as const,
    tecnologias: o.tecnologias,
    texto: [o.resumo, ...o.feitos].join(' '),
  })),
  // O artigo do TCC: as ferramentas dele estão no título e no resumo (Adapter, Gemini, Groq) e na lista dele.
  {
    nome: 'Artigo do TCC',
    tipo: 'Publicação' as const,
    tecnologias: publicacao.tecnologias,
    texto: `${publicacao.titulo} ${publicacao.resumo}`,
  },
]

export const normalizar = (nome: string) =>
  nome
    .toLowerCase()
    .split('/')[0]
    .replace(/\s+(api|css)$/, '')
    .trim()

/** Escapa os caracteres especiais de regex (o "." de "Next.js", por exemplo). */
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function usaFerramenta(lugar: Lugar, ferramenta: string): boolean {
  const alvo = normalizar(ferramenta)
  if (lugar.tecnologias.some((t) => normalizar(t) === alvo)) return true
  // No texto, a palavra inteira: "SQL" não pode casar com "MySQL" (\b não ajuda aqui, porque "My" é letra também, e
  // por isso usamos a vizinhança explícita: nem letra nem número antes ou depois).
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapar(alvo)}($|[^\\p{L}\\p{N}])`, 'iu').test(lugar.texto)
}

/** Os lugares que usam a ferramenta. */
export const ondeUsei = (ferramenta: string) => lugares.filter((l) => usaFerramenta(l, ferramenta))
