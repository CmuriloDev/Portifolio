import skyline from '../../../photos/skyline.webp'
import supra from '../../../photos/supra.webp'

/* Os carros da corrida: os dados de cada um (imagem e medidas), a disputa entre eles e como ficam virados na pista.
   Só dados e contas: nenhum componente, nenhum DOM. */

/**
 * Um carro na pista: a imagem recortada (de lado, apontando para a direita) e as medidas tiradas dela.
 * Tudo em px DA IMAGEM; a escala para a tela sai de comprimento / largura.
 */
export interface Carro {
  nome: string
  imagem: string
  largura: number
  altura: number
  /** A linha, na imagem, onde os pneus tocam o chão: é ela que fica sobre a pista. */
  chao: number
  /** O centro de cada roda (centro dos aros, que são simétricos: o centro deles é o eixo). */
  rodas: { x: number; y: number }[]
  /** O recorte que gira: o aro + um pouco do pneu, sem chegar no para-lama (senão ele giraria junto). */
  giroR: number
  /** O raio do pneu inteiro: é ele que rola no chão e define a velocidade de giro. */
  pneuR: number
  /** O comprimento do carro na tela, em px. */
  comprimento: number
  /** A cor do neon embaixo do carro. */
  neon: string
}

/** O seu carro. photos/skyline.png (recortado por scripts/recortar-fundo.ps1), convertido em photos/skyline.webp sem perdas: os mesmos pixels, 44% menor. */
export const SKYLINE: Carro = {
  nome: 'skyline',
  imagem: skyline,
  largura: 360,
  altura: 111,
  chao: 104,
  rodas: [
    { x: 77.5, y: 80.5 },
    { x: 292, y: 80.5 },
  ],
  giroR: 23,
  pneuR: 26.5,
  comprimento: 150,
  neon: '#2d8cff',
}

/** O rival. photos/supra.webp (o photos/supra.png convertido sem perdas): a ilustração photos/supra-pixel.jpeg (já removida) recortada do fundo azul por
 *  scripts/recortar-fundo-conectado.ps1 -Espelhar, cortada logo abaixo dos pneus e reduzida para 360 px de largura.
 *  As rodas foram medidas pelo centro do cubo, ampliando a imagem. */
export const SUPRA: Carro = {
  nome: 'supra',
  imagem: supra,
  largura: 360,
  altura: 108,
  chao: 108,
  rodas: [
    { x: 77.7, y: 81.6 },
    { x: 289.8, y: 81.6 },
  ],
  giroR: 22,
  pneuR: 26.5,
  comprimento: 150,
  neon: '#ff7a1a',
}

/** O comprimento do SEU carro na tela: é o que o rastro e o scroll usam. */
export let COMPRIMENTO_CARRO = SKYLINE.comprimento

/**
 * A disputa: quantos px o rival está à frente (+) ou atrás (-) de você, conforme o progresso do percurso (0 → 1).
 * Ele larga na frente; entre 35% e 65% do percurso você o alcança e ultrapassa (smoothstep = transição suave, sem
 * tranco); daí em diante ele fica para trás.
 */
export let VANTAGEM_MAX = 240
export function vantagemDoRival(progresso: number) {
  const t = Math.min(1, Math.max(0, (progresso - 0.35) / 0.3))
  const suave = t * t * (3 - 2 * t) // smoothstep: começa e termina devagar
  return VANTAGEM_MAX * (1 - 2 * suave)
}
/** O rival corre numa faixa ao lado (px): deslocado para o lado do "teto" dos carros, ele fica visualmente atrás. */
export let FAIXA_RIVAL = 8

/**
 * Escala os carros e a disputa (k = 1 no desktop; menor no celular, veja ajustarPistaParaTela em geometria.ts).
 * COMPRIMENTO_CARRO, VANTAGEM_MAX e FAIXA_RIVAL são "export let": quem os importa lê sempre o valor atual (uma
 * ligação viva do módulo, não uma cópia), então mudar aqui muda em todo lugar.
 */
export function escalarCarros(k: number) {
  SKYLINE.comprimento = Math.round(150 * k)
  SUPRA.comprimento = Math.round(150 * k)
  COMPRIMENTO_CARRO = SKYLINE.comprimento
  VANTAGEM_MAX = Math.round(240 * k)
  FAIXA_RIVAL = Math.round(8 * k)
}

/** Para onde o carro aponta. Ela é desenhada de lado, olhando para a direita, então:
 *  - para a direita (0°): como está;
 *  - para a esquerda (180°): espelhada (scale -1, 1); girar 180° a deixaria de cabeça para baixo;
 *  - para baixo (90°): girada 90°. Depois do giro o "teto" do carro aponta para a direita; na margem direita da página
 *    espelhamos (scale 1, -1, antes do giro) para o corpo ficar virado para dentro da tela, e não cortado na borda;
 *  - para cima (-90°): girada -90°. Depois do giro o teto aponta para a ESQUERDA; na metade esquerda espelhamos, para
 *    ele apontar para dentro (a direita). Sem este caso, um carro subindo seria desenhado virado para baixo, de ré. */
export function orientacao(angulo: number, naEsquerda: boolean) {
  if (Math.abs(angulo) < 1) return ''
  if (Math.abs(Math.abs(angulo) - 180) < 1) return 'scale(-1 1)'
  if (angulo < 0) return naEsquerda ? 'rotate(-90) scale(1 -1)' : 'rotate(-90)'
  return naEsquerda ? 'rotate(90)' : 'rotate(90) scale(1 -1)'
}

/** Para onde aponta o "teto" do carro na tela (um vetor unitário), conforme a orientação acima. */
export function teto(angulo: number, naEsquerda: boolean) {
  if (Math.abs(angulo) < 1 || Math.abs(Math.abs(angulo) - 180) < 1) return { x: 0, y: -1 }
  return naEsquerda ? { x: 1, y: 0 } : { x: -1, y: 0 }
}

