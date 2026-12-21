import type { ModuloEfeito } from '../lib/scheduler'

/**
 * A bandeira quadriculada de chegada, em pixel art, tremulando. Uma ilha rAF (ADR 0001): roda no scheduler e é a
 * única dona das colunas do pano. Do lado do Motion ela só LÊ um número (o quanto o carro já chegou).
 *
 * O pano é uma grade de COLUNAS × LINHAS pixels (cada um ampliado para PX px na tela), com o xadrez em 2×2.
 * Pixel art não deforma o desenho: em vez de entortar polígonos, cada COLUNA inteira sobe ou desce um número inteiro
 * de pixels, conforme uma onda que viaja do mastro para a ponta:
 *     deslocamento = arredondar(A · u · sen(2π · ONDAS · u − fase))      (u: 0 no mastro, 1 na ponta)
 * O fator u deixa o lado preso parado e a ponta solta balançando. A luz nas dobras é a opacidade de cada coluna.
 * Roda a 12 quadros por segundo: o movimento "em degraus" dos jogos 16-bit.
 */

export const COLUNAS = 16
export const LINHAS = 10
const ONDAS = 1.2

export function criarBandeira(
  colunas: SVGGElement[],
  /** De 0 (carro longe) a 1 (carro cruzou a linha): quanto mais perto, mais forte a bandeira tremula. */
  chegada: () => number,
): ModuloEfeito {
  // Fase acumulada (fase += velocidade · dt): a velocidade pode mudar sem a onda dar um salto.
  let fase = 0

  return {
    nome: 'bandeira-de-chegada',
    fps: 12,
    start() {},
    stop() {},
    update(_agora, dt) {
      const forca = chegada()
      const amplitude = 1.2 + forca * 1.8 // em pixels do pano
      fase += ((4 + forca * 6) * dt) / 1000

      colunas.forEach((coluna, i) => {
        const u = (i + 0.5) / COLUNAS
        const angulo = 2 * Math.PI * ONDAS * u - fase
        // Em pixels do PANO: as colunas vivem dentro de um scale(PX), que amplia para a tela.
        const dy = Math.round(amplitude * u * Math.sin(angulo))
        coluna.setAttribute('transform', `translate(0 ${dy})`)
        // A luz: colunas viradas para a luz em 1, nas dobras de sombra em 0.7. Em degraus de 0.1 (pixel art).
        const luz = Math.round((0.85 + 0.15 * Math.cos(angulo)) * 10) / 10
        coluna.setAttribute('opacity', String(luz))
      })
    },
  }
}
