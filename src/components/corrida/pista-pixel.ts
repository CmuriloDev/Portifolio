import { PX } from '../../efeitos/pixel'
import { LARGURA_ASFALTO, LARGURA_PISTA, type Geometria } from './geometria'

/** A linha quadriculada de chegada: os últimos CHEGADA px do caminho. A largada: os primeiros LARGADA px. */
export const CHEGADA = 8
export const LARGADA = 8

/**
 * Pinta a pista em pixel art: um canvas de baixa resolução (1 pixel = PX px na tela), pixel a pixel.
 * Para cada pixel, duas medidas em relação ao caminho decidem a cor:
 *   - a DISTÂNCIA até o caminho: perto = asfalto; um pouco mais longe = zebra; na beirada = contorno escuro;
 *     longe = vazio. Nos cantos, a distância forma um arco: as curvas saem arredondadas sozinhas;
 *   - a POSIÇÃO AO LONGO do caminho (s): alterna os blocos vermelhos e brancos da zebra, o tracejado da faixa central
 *     e marca a largada e a chegada quadriculadas.
 * Devolve a imagem como data URL (um PNG dentro de uma string), para o <image> do SVG.
 */
export function desenharPista(
  geo: Geometria,
  /** Pintar a largada quadriculada no começo / a chegada no fim: só o trecho que começa / termina o percurso. */
  { largada = true, chegada = true, desde = 0 }: { largada?: boolean; chegada?: boolean; desde?: number } = {},
) {
  const L = Math.ceil(geo.largura / PX)
  const A = Math.ceil(geo.altura / PX)
  const meiaPista = LARGURA_PISTA / 2
  const meioAsfalto = LARGURA_ASFALTO / 2

  // Para cada pixel: a menor distância até o caminho e a posição s do ponto mais próximo.
  const distancia = new Float32Array(L * A).fill(Infinity)
  const posicao = new Float32Array(L * A)
  for (const seg of geo.segmentos) {
    // Só os pixels perto do segmento (a caixa dele, alargada pela pista e pelo contorno).
    const folga = meiaPista + PX
    const ix0 = Math.max(0, Math.floor((Math.min(seg.x1, seg.x2) - folga) / PX))
    const ix1 = Math.min(L - 1, Math.ceil((Math.max(seg.x1, seg.x2) + folga) / PX))
    const iy0 = Math.max(0, Math.floor((Math.min(seg.y1, seg.y2) - folga) / PX))
    const iy1 = Math.min(A - 1, Math.ceil((Math.max(seg.y1, seg.y2) + folga) / PX))
    const dx = seg.x2 - seg.x1
    const dy = seg.y2 - seg.y1
    const len2 = dx * dx + dy * dy || 1
    for (let iy = iy0; iy <= iy1; iy++)
      for (let ix = ix0; ix <= ix1; ix++) {
        const cx = (ix + 0.5) * PX // o centro do pixel, em px de tela
        const cy = (iy + 0.5) * PX
        // Projeção do ponto no segmento (t de 0 a 1): o ponto mais próximo do segmento.
        const t = Math.max(0, Math.min(1, ((cx - seg.x1) * dx + (cy - seg.y1) * dy) / len2))
        const d = Math.hypot(cx - (seg.x1 + t * dx), cy - (seg.y1 + t * dy))
        const k = iy * L + ix
        if (d < distancia[k]) {
          distancia[k] = d
          posicao[k] = seg.inicio + t * seg.comprimento
        }
      }
  }

  const canvas = document.createElement('canvas')
  canvas.width = L
  canvas.height = A
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(L, A)
  const pintar = (k: number, hex: number) => {
    img.data[k * 4] = hex >> 16
    img.data[k * 4 + 1] = (hex >> 8) & 255
    img.data[k * 4 + 2] = hex & 255
    img.data[k * 4 + 3] = 255
  }

  for (let k = 0; k < L * A; k++) {
    const d = distancia[k]
    if (d > meiaPista + PX) continue // longe: vazio (transparente)
    const s = posicao[k]
    if (s < desde) continue // trecho emprestado: quem pinta a pista ali é o trecho de cima
    const ix = k % L
    const iy = Math.floor(k / L)
    const xadrez = (ix + iy) % 2 === 0 ? 0xf2f2f2 : 0x16181c

    if (d > meiaPista)
      pintar(k, 0x0b0c0f) // o contorno escuro de 1 pixel em volta da pista
    else if ((largada && s < LARGADA) || (chegada && s > geo.total - CHEGADA))
      pintar(k, xadrez) // largada e chegada
    else if (d > meioAsfalto)
      pintar(k, Math.floor(s / 8) % 2 ? 0xd62828 : 0xeeeeee) // zebra, blocos de 8 px
    else if (d < PX / 2 && Math.floor(s / 16) % 2 === 0)
      pintar(k, 0xc8c8c8) // faixa central tracejada
    else {
      // O asfalto, com uma textura de pixels um pouco mais claros espalhados (um "ruído" fixo, sem sorteio:
      // a mesma conta dá sempre o mesmo pixel, então a pista não "pisca" ao ser redesenhada).
      const ruido = (ix * 73856093) ^ (iy * 19349663)
      pintar(k, (ruido & 15) === 0 ? 0x34383f : 0x272a30)
    }
  }
  ctx.putImageData(img, 0, 0)
  return { url: canvas.toDataURL(), largura: L, altura: A }
}
