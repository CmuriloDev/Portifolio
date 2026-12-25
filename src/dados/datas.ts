/**
 * As contas de tempo dos Capítulos, a partir das datas do currículo ("Jul. 2026", "Ago. 2023"...). Tudo é contado em
 * MESES desde o ano zero (ano × 12 + mês), o que deixa as diferenças triviais: fim − início.
 */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "Jul. 2026" → meses desde o ano zero. */
export function emMeses(data: string): number {
  const [mes, ano] = data.toLowerCase().replace('.', '').split(/\s+/)
  return Number(ano) * 12 + MESES.indexOf(mes.slice(0, 3))
}

/** O mês de hoje, na mesma unidade. */
export const hojeEmMeses = (hoje = new Date()) => hoje.getFullYear() * 12 + hoje.getMonth()

/** Quantos meses um período dura, contando o mês de início e o de fim (sem fim = até hoje). */
export function duracaoEmMeses(p: { inicio: string; fim?: string }, hoje = new Date()): number {
  const fim = p.fim ? emMeses(p.fim) : hojeEmMeses(hoje)
  return Math.max(1, fim - emMeses(p.inicio) + 1)
}

/** 6 → "6 meses"; 14 → "1 ano e 2 meses"; 24 → "2 anos". */
export function duracaoPorExtenso(meses: number): string {
  const anos = Math.floor(meses / 12)
  const resto = meses % 12
  const a = anos === 1 ? '1 ano' : `${anos} anos`
  const m = resto === 1 ? '1 mês' : `${resto} meses`
  if (anos === 0) return m
  return resto === 0 ? a : `${a} e ${m}`
}

/** Quanto de um período já passou (0 a 1). Antes do início é 0; depois do fim, 1. */
export function andamento(p: { inicio: string; fim: string }, hoje = new Date()): number {
  const inicio = emMeses(p.inicio)
  const total = emMeses(p.fim) - inicio
  return Math.min(1, Math.max(0, (hojeEmMeses(hoje) - inicio) / total))
}
