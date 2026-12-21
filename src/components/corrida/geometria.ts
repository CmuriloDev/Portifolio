import { naGrade, PX } from '../../efeitos/pixel'
import { COMPRIMENTO_CARRO, teto } from './carros'

/* A geometria da corrida: medir a página, montar o caminho em zigue-zague, mapear o scroll para o comprimento do
   caminho e achar pontos nele. Só contas: nenhum componente. */

/** Quantos px de scroll o carro leva para cruzar a tela numa curva. Maior = travessia mais lenta. */
export const JANELA = 260
/** A largura da pista, em px, de zebra a zebra. O asfalto é um pouco mais estreito (as zebras aparecem nas bordas). */
export const LARGURA_PISTA = 40
export const LARGURA_ASFALTO = 24

/** Onde fica a linha de leitura, em fração da altura da tela. */
export const LEITURA = 0.6

export interface Segmento {
  x1: number
  y1: number
  x2: number
  y2: number
  /** Comprimento acumulado no início do segmento. */
  inicio: number
  comprimento: number
}

export interface Geometria {
  largura: number
  altura: number
  d: string
  segmentos: Segmento[]
  total: number
  /** As curvas: ponto e comprimento em que o carro passa por elas. */
  curvas: { x: number; y: number; em: number }[]
  /** A tabela do passo 2: scroll (relativo ao topo do rastro) → comprimento. */
  entrada: number[]
  saida: number[]
}

/** Passo 1: monta o caminho a partir das posições dos Capítulos. */
export function medir(raiz: HTMLElement): Geometria | null {
  const largura = raiz.clientWidth
  const altura = raiz.scrollHeight
  const capitulos = [...raiz.querySelectorAll<HTMLElement>(':scope > .corrida__conteudo > section')]
  if (capitulos.length === 0 || largura === 0) return null

  // As margens: a pista corre no meio do respiro lateral dos Capítulos.
  // A pista tem LARGURA_PISTA de largura: a margem é no mínimo meia pista, para ela não sair da tela no celular.
  const margem = Math.max(LARGURA_PISTA / 2 + 4, Math.min(largura * 0.035, 56))
  // Tudo alinhado à grade de pixels (naGrade), para a pista pixelada e o rastro de LED caírem nos mesmos pixels.
  const xs = [naGrade(margem), naGrade(largura - margem)]

  // Os vértices: começa no topo, à esquerda; em cada emenda vira para o outro lado.
  const pontos: { x: number; y: number }[] = [{ x: xs[0], y: PX / 2 }]
  let lado = 0
  for (const cap of capitulos.slice(1)) {
    const y = cap.offsetTop
    pontos.push({ x: xs[lado], y: naGrade(y) })
    lado = 1 - lado
    pontos.push({ x: xs[lado], y: naGrade(y) })
  }
  // O alcance: o scroll máximo da página leva a linha de leitura só até (altura - 40% da tela), e não até o fim do
  // rastro. Tudo o que o caminho precisa fazer tem de caber antes disso, senão o carro nunca chega.
  const alcance = altura - innerHeight * (1 - LEITURA)

  // O fim: a última reta desce até o meio do último Capítulo, onde (no futuro) fica o Portal. Mas nunca abaixo do
  // alcance menos a janela da travessia final, para a chegada ao centro caber no scroll que existe.
  // O fim fica 90 px abaixo do conteúdo do último Capítulo (o último filho dele), onde a reta final não cruza texto.
  // Ele pode ficar abaixo do alcance da linha de leitura: a tabela do passo 2 encaixa a chegada no scroll que existe.
  const ultimo = capitulos[capitulos.length - 1]
  const conteudo = ultimo.lastElementChild as HTMLElement | null
  const fimDoConteudo = conteudo ? conteudo.offsetTop + conteudo.offsetHeight : ultimo.offsetHeight * 0.6
  const yFim = naGrade(Math.min(ultimo.offsetTop + fimDoConteudo + 90, altura - 30))
  pontos.push({ x: xs[lado], y: yFim })
  pontos.push({ x: naGrade(largura / 2), y: yFim })

  const segmentos: Segmento[] = []
  let total = 0
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1]
    const b = pontos[i]
    const comprimento = Math.abs(b.x - a.x) + Math.abs(b.y - a.y) // só retas na horizontal ou na vertical
    segmentos.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, inicio: total, comprimento })
    total += comprimento
  }

  // Passo 2: a tabela scroll → comprimento. Para cada segmento horizontal, abrimos a janela em volta da altura dele.
  // Os trechos verticais entre duas janelas ficam com o scroll que sobrou (interpolação linear).
  const entrada: number[] = [0]
  const saida: number[] = [0]
  const ultimoSegmento = segmentos[segmentos.length - 1]
  for (const s of segmentos) {
    if (s.y1 !== s.y2) continue // vertical: entra só pelos pontos das janelas
    let antes = s.y1 - JANELA / 2
    // A chegada (último segmento): a linha de leitura nunca alcança o fim da página, então a janela dela termina
    // exatamente no alcance, ou seja, quando o scroll acaba. Assim o carro chega à ponta sem a página precisar crescer.
    if (s === ultimoSegmento) antes = Math.min(antes, alcance - JANELA)
    antes = Math.max(antes, entrada[entrada.length - 1] + 1)
    if (s === ultimoSegmento) {
      // Na chegada, o comprimento vai até total + COMPRIMENTO_CARRO: o rastro aceso termina na traseira do carro
      // (comprimento - COMPRIMENTO_CARRO), então só assim a linha se completa até a ponta, com o carro estacionada nela.
      entrada.push(antes, Math.max(antes + 1, alcance))
      saida.push(s.inicio, total + COMPRIMENTO_CARRO)
    } else {
      entrada.push(antes, antes + JANELA)
      saida.push(s.inicio, s.inicio + s.comprimento)
    }
  }

  const curvas = pontos.slice(1, -1).map((p) => {
    const s = segmentos.find((seg) => seg.x1 === p.x && seg.y1 === p.y)
    return { ...p, em: s ? s.inicio : total }
  })

  const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  return { largura, altura, d, segmentos, total, curvas, entrada, saida }
}

/** Interpolação linear numa tabela crescente (o "entre dois pontos" do passo 2). */
export function interpolar(v: number, entrada: number[], saida: number[]) {
  if (v <= entrada[0]) return saida[0]
  for (let i = 1; i < entrada.length; i++) {
    if (v <= entrada[i]) {
      const t = (v - entrada[i - 1]) / (entrada[i] - entrada[i - 1])
      return saida[i - 1] + t * (saida[i] - saida[i - 1])
    }
  }
  return saida[saida.length - 1]
}

/** O ponto do caminho a um dado comprimento, e para onde o carro aponta ali (em graus). */
export function pontoEm(geo: Geometria, comprimento: number) {
  const s =
    geo.segmentos.find((seg) => comprimento <= seg.inicio + seg.comprimento) ?? geo.segmentos[geo.segmentos.length - 1]
  const t = s.comprimento === 0 ? 0 : Math.min(1, Math.max(0, (comprimento - s.inicio) / s.comprimento))
  return {
    x: s.x1 + (s.x2 - s.x1) * t,
    y: s.y1 + (s.y2 - s.y1) * t,
    angulo: (Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180) / Math.PI,
  }
}

/**
 * O caminho do RIVAL: o mesmo zigue-zague, deslocado `faixa` px para o lado do teto (a faixa dele).
 * Cada segmento tem o seu deslocamento (teto()). Como o caminho só tem retas horizontais e verticais, num canto basta
 * SOMAR os deslocamentos das duas retas que se encontram ali: uma move o x, a outra move o y.
 */
export function caminhoParalelo(geo: Geometria, faixa: number) {
  const desloc = geo.segmentos.map((seg) => {
    const angulo = (Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1) * 180) / Math.PI
    const t = teto(angulo, (seg.x1 + seg.x2) / 2 < geo.largura / 2)
    return { x: t.x * faixa, y: t.y * faixa }
  })
  const pontos = geo.segmentos.map((seg, i) => {
    const antes = desloc[i - 1] ?? { x: 0, y: 0 }
    // Somar dois deslocamentos iguais (duas retas na mesma direção) dobraria: só soma o que é de outro eixo.
    return {
      x: seg.x1 + desloc[i].x + (antes.x !== desloc[i].x ? antes.x : 0),
      y: seg.y1 + desloc[i].y + (antes.y !== desloc[i].y ? antes.y : 0),
    }
  })
  const ultimo = geo.segmentos[geo.segmentos.length - 1]
  const fim = desloc[desloc.length - 1]
  pontos.push({ x: ultimo.x2 + fim.x, y: ultimo.y2 + fim.y })
  return pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
}

