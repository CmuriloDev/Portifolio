import { naGrade } from '../../efeitos/pixel'
import { COMPRIMENTO_CARRO, escalarCarros, teto } from './carros'

/* A geometria da corrida: medir a página, montar o caminho em zigue-zague, mapear o scroll para o comprimento do
   caminho e achar pontos nele. Só contas: nenhum componente. */

/** A distância da pista até a borda da tela, em px: o meio do respiro lateral dos Capítulos. No mínimo meia pista,
 *  para ela não sair da tela no celular. A Curva e a Corrida usam a mesma, para as pontas se encontrarem. */
export const margemDaPista = (largura: number) => Math.max(LARGURA_PISTA / 2 + 4, Math.min(largura * 0.035, 56))

/** Quantos px de scroll o carro leva para cruzar a tela numa curva. Maior = travessia mais lenta. */
export const JANELA = 260
/** A largura da pista, em px, de borda a borda: cabem os dois carros lado a lado. */
export let LARGURA_PISTA = 40
/** A calçada de cada lado, por fora do meio-fio (px): piso escuro, dividido em placas por juntas, com uma guia clara
 *  de 1 px na borda de fora. */
export let CALCADA = 12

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


/** A altura da reta do topo da Stack, onde a Curva atravessa: a Corrida começa nela (veja `acima` em medir). */
export const RETA_DO_TOPO = 52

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
  /** Quantos px de altura o caminho sobe ACIMA do rastro, sobre o trecho de cima (0 se nada). O SVG sobe junto. */
  acima: number
  /** Quanto do COMPRIMENTO do caminho é emprestado do trecho de cima (0 se nada): ali a pista não é pintada, porque
   *  quem a pinta é o trecho de cima. */
  emprestado: number
  /** O comprimento em que este trecho assume os carros do trecho de cima (antes disso, os carros dele ficam ocultos). */
  troca: number
}

/** O pedaço da reta do topo da Stack que a Corrida também percorre, antes da quina: um carro e um respiro. Assim, na
 *  troca, o carro está na MESMA posição e na MESMA direção nos dois trechos (deitado na reta, com a frente na quina). */
export let RETA_DA_TROCA = COMPRIMENTO_CARRO + 40

/**
 * A pista proporcional à tela. No desktop ela tem 64 px de largura (40 de asfalto + 12 de calçada de cada lado); num
 * celular de 390 px isso tiraria um terço da largura do texto. Até 600 px de tela, tudo encolhe para 60%: asfalto,
 * calçada, carros, a distância entre eles e a margem (que depende de LARGURA_PISTA). A pista continua lá, inteira,
 * só no tamanho da tela. O CSS faz o mesmo com o respiro dos Capítulos (--livre, em capitulos.css).
 * Roda ao carregar o módulo e no começo de cada medição (medir, e o render da Curva): assim a escala é sempre a da
 * tela atual, sem depender da ordem em que os ouvintes de resize disparam.
 */
export const LIMITE_CELULAR = 600
export function ajustarPistaParaTela(largura: number) {
  const k = largura <= LIMITE_CELULAR ? 0.6 : 1
  LARGURA_PISTA = Math.round(40 * k)
  CALCADA = Math.round(12 * k)
  escalarCarros(k)
  RETA_DA_TROCA = COMPRIMENTO_CARRO + Math.round(40 * k)
}
if (typeof window !== 'undefined') ajustarPistaParaTela(window.innerWidth)

/**
 * Monta os segmentos, o comprimento total e o `d` do SVG a partir dos vértices de um caminho só com retas horizontais
 * e verticais. Serve aos dois trechos: a Corrida (vértices medidos nos Capítulos) e a Curva (vértices na faixa).
 */
export function montar(pontos: { x: number; y: number }[]) {
  const segmentos: Segmento[] = []
  let total = 0
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1]
    const b = pontos[i]
    const comprimento = Math.abs(b.x - a.x) + Math.abs(b.y - a.y) // só retas na horizontal ou na vertical
    segmentos.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, inicio: total, comprimento })
    total += comprimento
  }
  const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  return { segmentos, total, d }
}

/**
 * Passo 1: monta o caminho a partir das posições dos Capítulos.
 * @param ladoInicial por qual margem a pista começa (0 = esquerda, 1 = direita): a mesma em que o trecho de cima a
 *   entregou, para as pontas se encontrarem.
 */
export function medir(raiz: HTMLElement, ladoInicial: 0 | 1 = 0, acima = 0): Geometria | null {
  // A escala da pista é acertada aqui, na própria medição: quem remede (o ResizeObserver da Corrida pode disparar
  // antes do evento resize da janela) nunca mede com a escala da tela anterior.
  ajustarPistaParaTela(window.innerWidth)
  const largura = raiz.clientWidth
  // acima: o caminho começa esse tanto ACIMA do rastro, sobre o fim do trecho de cima. O SVG sobe junto (top: -acima)
  // e todo y aqui é medido do topo do SVG, por isso os offsetTop dos Capítulos ganham + acima.
  const altura = raiz.scrollHeight + acima
  const capitulos = [...raiz.querySelectorAll<HTMLElement>(':scope > .corrida__conteudo > section')]
  if (capitulos.length === 0 || largura === 0) return null

  // As margens: a pista corre no meio do respiro lateral dos Capítulos.
  // A pista tem LARGURA_PISTA de largura: a margem é no mínimo meia pista, para ela não sair da tela no celular.
  const margem = margemDaPista(largura)
  // Tudo alinhado à grade de pixels (naGrade), para a pista pixelada e o rastro de LED caírem nos mesmos pixels.
  const xs = [naGrade(margem), naGrade(largura - margem)]

  // Os vértices: começa no topo, na margem do ladoInicial; em cada emenda vira para o outro lado.
  // Começa em y = 0: a ponta encosta na ponta do trecho de cima.
  // Com trecho emprestado, o caminho começa um pouco antes da quina, na reta do topo (RETA_DA_TROCA), e só então desce.
  const pontos: { x: number; y: number }[] = [{ x: xs[ladoInicial], y: 0 }]
  if (acima > 0) pontos.unshift({ x: xs[ladoInicial] - RETA_DA_TROCA, y: 0 })
  let lado: number = ladoInicial
  for (const cap of capitulos.slice(1)) {
    const y = cap.offsetTop + acima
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
  // Num Capítulo que para na tela (capitulo--parado, como o Contato com o vídeo), o último filho é o palco grudado: o
  // offsetTop dele é o da posição original (uma tela só). O conteúdo de fato vai até o pé da seção, menos o padding
  // de baixo, que é onde o palco desgruda.
  const parado = ultimo.classList.contains('capitulo--parado')
  const fimDoConteudo = parado
    ? ultimo.offsetHeight - parseFloat(getComputedStyle(ultimo).paddingBottom)
    : conteudo
      ? conteudo.offsetTop + conteudo.offsetHeight
      : ultimo.offsetHeight * 0.6
  const yFim = naGrade(Math.min(ultimo.offsetTop + acima + fimDoConteudo + 90, altura - 30))
  pontos.push({ x: xs[lado], y: yFim })
  pontos.push({ x: naGrade(largura / 2), y: yFim })

  const { segmentos, total, d } = montar(pontos)

  // Passo 2: a tabela scroll → comprimento. Para cada segmento horizontal, abrimos a janela em volta da altura dele.
  // Os trechos verticais entre duas janelas ficam com o scroll que sobrou (interpolação linear).
  // O trecho emprestado. Na hora em que a Curva solta a tela, a linha de leitura está a `solta` px do topo do caminho,
  // e os carros estão na quina (comprimento RETA_DA_TROCA): é a troca. Antes disso o comprimento fica abaixo da troca
  // (os carros da Corrida ficam ocultos). Depois, o carro desce MAIS RÁPIDO que o scroll até alcançar a linha de
  // leitura no topo do rastro (comprimento = RETA_DA_TROCA + acima). Dali em diante, a regra de sempre.
  const emprestado = acima > 0 ? RETA_DA_TROCA + acima : 0
  const solta = innerHeight * LEITURA - RETA_DO_TOPO
  const entrada: number[] = acima > 0 ? [0, solta, acima] : [0]
  const saida: number[] = acima > 0 ? [0, RETA_DA_TROCA, emprestado] : [0]
  const ultimoSegmento = segmentos[segmentos.length - 1]
  for (const s of segmentos) {
    if (s.inicio < emprestado) continue // o trecho emprestado já está na tabela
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

  return { largura, altura, d, segmentos, total, curvas, entrada, saida, acima, emprestado, troca: RETA_DA_TROCA }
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
