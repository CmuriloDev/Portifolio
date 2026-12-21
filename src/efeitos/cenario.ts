import type { ModuloEfeito } from '../lib/scheduler'
import { PX } from './pixel'

/**
 * O cenário da Abertura: uma avenida em pseudo-3D, em pixel art, com a cidade no horizonte. Uma ilha rAF (ADR 0001):
 * roda no scheduler e é a única dona do canvas.
 *
 * O falso 3D, a técnica dos jogos de corrida dos anos 80/90: não há modelo 3D, só uma conta por LINHA da tela.
 *   - Uma linha a `dy` pixels abaixo do horizonte enxerga o chão a uma distância proporcional a 1/dy. Chamamos de
 *     p = dy / (altura até o pé) a "proximidade": 0 no horizonte, 1 no pé da tela. A distância é 1/p.
 *   - Tudo que tem tamanho no chão (largura da pista, poste) é multiplicado por p: longe, pequeno; perto, grande.
 *   - O movimento: listras alternam por (distância + posição) % 1; somar à posição a cada quadro traz as listras na
 *     sua direção. Nada se move de verdade: só a conta muda.
 *   - A curva: o centro da pista em cada linha é deslocado por curva · (1 − p)². Perto de você (p ≈ 1) não desloca;
 *     no horizonte, desloca tudo: a pista "se dobra" lá na frente.
 *
 * O canvas tem 1/PX da resolução da tela e é ampliado com image-rendering: pixelated (no CSS): a conta é feita em
 * baixa resolução, então tudo sai em blocos de PX px, o pixel do tema.
 */

// A paleta: poucas cores, em faixas (pixel art não usa degradê suave).
const CEU = ['#f5f3ee', '#f4ece0', '#f3e2cc', '#f2d5b4', '#f0c49b']
const SOL = '#ff8a3d'
const CIDADE_LONGE = '#c9b9b0'
const CIDADE_PERTO = '#7d7f8f'
const JANELA = '#ffd77a'
const CHAO = ['#4a4d57', '#44474f']
const ZEBRA = ['#e10600', '#f2f2f2']
const ASFALTO = ['#2b2e35', '#282a31']
const FAIXA = '#e8e8e8'
const POSTE = '#1d1f24'
const LAMPADA = '#ffe9a8'

/** Quantas listras (zebra, faixa do chão) cabem em 1 unidade de distância. Perto da câmera a distância vai só de 1 a
 *  2, então é preciso várias por unidade para as listras passarem curtas e rápidas: é isso que dá a velocidade. */
const LISTRAS = 4
/** O quanto a curva desloca o horizonte, em fração da largura. */
const DOBRA = 0.35

/** Um sorteio com semente fixa (LCG): a mesma semente dá sempre a mesma cidade, sem "pular" a cada recarga. */
function sorteio(semente: number) {
  let s = semente
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

/**
 * Pinta uma camada da cidade num canvas à parte, uma vez só: prédios de larguras e alturas sorteadas, lado a lado, com
 * janelas acesas aqui e ali. O desenho depois é só copiado (drawImage), deslizando de lado para o parallax.
 */
function pintarCidade(largura: number, altura: number, cor: string, janelas: boolean, semente: number) {
  const c = document.createElement('canvas')
  c.width = largura
  c.height = altura
  const ctx = c.getContext('2d')!
  const r = sorteio(semente)
  let x = 0
  while (x < largura) {
    const w = 6 + Math.floor(r() * 12)
    const h = Math.floor(altura * (0.3 + r() * 0.7))
    ctx.fillStyle = cor
    ctx.fillRect(x, altura - h, w, h)
    // Uma antena em alguns prédios: 1 pixel de largura.
    if (r() < 0.25) ctx.fillRect(x + Math.floor(w / 2), altura - h - 3, 1, 3)
    if (janelas) {
      ctx.fillStyle = JANELA
      for (let jy = altura - h + 2; jy < altura - 2; jy += 3)
        for (let jx = x + 1; jx < x + w - 1; jx += 2) if (r() < 0.22) ctx.fillRect(jx, jy, 1, 1)
    }
    x += w + (r() < 0.3 ? 1 : 0)
  }
  return c
}

export function criarCenario(canvas: HTMLCanvasElement, estatico: boolean): ModuloEfeito {
  const ctx = canvas.getContext('2d')!
  let L = 0
  let A = 0
  let horizonte = 0
  let longe: HTMLCanvasElement
  let perto: HTMLCanvasElement
  // O estado do "jogo": quanto já andamos, a curva atual e o deslocamento da cidade.
  let posicao = 0
  let tempo = 0
  let deslizar = 0

  /** Ajusta a resolução do canvas à tela (1 pixel do canvas = PX px) e repinta a cidade nessa escala. */
  const medir = () => {
    L = Math.max(1, Math.ceil(canvas.clientWidth / PX))
    A = Math.max(1, Math.ceil(canvas.clientHeight / PX))
    canvas.width = L
    canvas.height = A
    horizonte = Math.round(A * 0.52)
    longe = pintarCidade(L * 2, Math.round(A * 0.2), CIDADE_LONGE, false, 7)
    perto = pintarCidade(L * 2, Math.round(A * 0.14), CIDADE_PERTO, true, 42)
  }
  const observador = new ResizeObserver(() => {
    medir()
    desenhar()
  })

  /** Copia uma camada da cidade, repetida de lado (o % dá a volta), deslocada por `x`. */
  const cidade = (camada: HTMLCanvasElement, x: number) => {
    const w = camada.width
    const inicio = -(((x % w) + w) % w)
    for (let cx = inicio; cx < L; cx += w) ctx.drawImage(camada, cx, horizonte - camada.height)
  }

  const desenhar = () => {
    const curva = Math.sin(tempo * 0.00018) * 0.9 // de -0,9 a 0,9, mudando devagar
    /** O centro da pista na proximidade p. Uma função só, para pista e postes nunca se desencontrarem. */
    const centroEm = (p: number) => L / 2 + curva * L * DOBRA * (1 - p) * (1 - p)

    // 1. O céu: faixas horizontais de cor, cada vez mais quentes perto do horizonte.
    const faixa = Math.ceil(horizonte / CEU.length)
    CEU.forEach((cor, i) => {
      ctx.fillStyle = cor
      ctx.fillRect(0, i * faixa, L, faixa)
    })

    // 2. O sol: um disco pixelado meio escondido atrás da cidade, cortado por listras que engrossam para baixo.
    const sx = Math.round(L * 0.5 - curva * L * 0.08)
    const raio = Math.round(A * 0.17)
    ctx.fillStyle = SOL
    for (let dy = -raio; dy <= 0; dy++) {
      const listra = dy > -raio * 0.55 && (dy + 1000) % Math.max(2, Math.round(4 + dy / 6)) === 0
      if (listra) continue
      const meia = Math.round(Math.sqrt(raio * raio - dy * dy))
      ctx.fillRect(sx - meia, horizonte - Math.round(A * 0.04) + dy, meia * 2, 1)
    }

    // 3. A cidade em duas camadas: a de trás desliza menos que a da frente (parallax).
    cidade(longe, deslizar * 0.4)
    cidade(perto, deslizar)

    // 4. O chão e a pista, linha por linha, do horizonte até o pé da tela.
    const fundo = A - horizonte
    for (let y = horizonte; y < A; y++) {
      const p = (y - horizonte + 1) / fundo // a proximidade: ~0 no horizonte, 1 no pé
      const distancia = 1 / p
      const z = distancia + posicao
      const centro = centroEm(p)
      const meiaPista = L * 0.42 * p
      const zebra = meiaPista * 0.12
      const par = Math.floor(z * LISTRAS) % 2 // qual das duas cores desta "fatia" do chão

      ctx.fillStyle = CHAO[par]
      ctx.fillRect(0, y, L, 1)
      ctx.fillStyle = ZEBRA[par]
      ctx.fillRect(Math.round(centro - meiaPista - zebra), y, Math.round(meiaPista * 2 + zebra * 2), 1)
      ctx.fillStyle = ASFALTO[par]
      ctx.fillRect(Math.round(centro - meiaPista), y, Math.round(meiaPista * 2), 1)
      // As faixas: duas linhas tracejadas, dividindo a avenida em 3 pistas.
      if (Math.floor(z * LISTRAS) % 4 < 2) {
        ctx.fillStyle = FAIXA
        const fw = Math.max(1, Math.round(meiaPista * 0.03))
        for (const k of [-1 / 3, 1 / 3]) ctx.fillRect(Math.round(centro + meiaPista * k - fw / 2), y, fw, 1)
      }
    }

    // 5. Os postes de luz, dos dois lados, a cada 2 unidades de distância. Do mais longe para o mais perto: o de perto
    // é pintado por último e fica na frente. Cada um usa a mesma conta: p = 1/distância.
    const ESPACO = 2
    const primeiro = ESPACO - (posicao % ESPACO)
    const distancias = []
    for (let d = primeiro; d < 40; d += ESPACO) if (d > 0.9) distancias.push(d)
    for (const d of distancias.reverse()) {
      const p = 1 / d
      const y = Math.round(horizonte + p * fundo - 1)
      const centro = centroEm(p)
      const altura = Math.max(2, Math.round(A * 0.55 * p))
      const larg = Math.max(1, Math.round(3 * p * (L / 320)))
      for (const lado of [-1, 1]) {
        const x = Math.round(centro + lado * L * 0.42 * p * 1.35)
        ctx.fillStyle = POSTE
        ctx.fillRect(x - Math.floor(larg / 2), y - altura, larg, altura)
        // O braço, virado para a pista, e a lâmpada na ponta.
        const braco = Math.max(1, Math.round(altura * 0.18))
        const bx = lado < 0 ? x : x - braco
        ctx.fillRect(bx, y - altura, braco, larg)
        ctx.fillStyle = LAMPADA
        ctx.fillRect(lado < 0 ? x + braco - larg : x - braco, y - altura + larg, larg, larg)
      }
    }
  }

  return {
    nome: 'cenario-da-abertura',
    // 30 quadros por segundo: o passo de jogo antigo, pela metade do custo.
    fps: 30,
    start() {
      medir()
      observador.observe(canvas)
      desenhar()
    },
    stop() {
      observador.disconnect()
    },
    update(_agora, dt) {
      if (estatico) return
      tempo += dt
      posicao += dt * 0.004 // a velocidade: unidades de distância por ms
      deslizar += Math.sin(tempo * 0.00018) * 0.9 * dt * 0.02 // a cidade escorrega para o lado da curva
      desenhar()
    },
  }
}
