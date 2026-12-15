import mascaraPng from '../../photos/mascara.png'
import { liberar, ponteiro, usar } from '../lib/mouse'
import { adicionar, remover, type ModuloEfeito } from '../lib/scheduler'

/**
 * Tinta: a Máscara só aparece onde o ponteiro passa, e, ao passar sobre ela, arremessa caracteres de código.
 *
 * O SVG da Máscara tem dois pools fixos de formas:
 *   - o rastro (<circle data-gota>): só existe dentro da <mask>, então só revela a Máscara por onde o ponteiro passa;
 *   - os respingos (<text data-respingo>): caracteres de código acesos, por cima de tudo, voando para fora da Máscara.
 *     Enquanto voam, embaralham (trocam de caractere); no fim, assentam num caractere e se apagam.
 * A cada quadro:
 *   1. converte o ponteiro de pixels da tela para coordenadas do viewBox;
 *   2. solta gotas ao longo do caminho percorrido desde o último quadro (para não haver buracos num movimento rápido);
 *      e, só se o ponteiro estiver em cima da Máscara (teste no alfa do PNG), respingos na direção do movimento;
 *   3. move cada gota: respingos freiam com o ar e caem com a gravidade; o tamanho segue a idade;
 *   4. escreve a geometria nas formas do pool: círculos do rastro (cx, cy, r) e textos dos respingos (x, y, tamanho,
 *      opacidade e o próprio caractere).
 * Quando o ponteiro sai e a última gota morre, o módulo se remove do scheduler, e o laço rAF para.
 */

/** Vida de uma gota do rastro e de um respingo, em ms. */
const VIDA_RASTRO_MS = 900
const VIDA_RESPINGO_MS = 1300
/** Distância entre duas gotas do rastro, em unidades do viewBox. */
const ESPACAMENTO = 45
/** Raio da gota principal (no cursor), em unidades do viewBox: a "pequena área" revelada. */
const RAIO_RASTRO = 150
/** Respingos por unidade de distância percorrida: mais rápido = mais respingos. */
const RESPINGOS_POR_UNIDADE = 0.035
/** Quanto da velocidade do mouse o respingo herda. */
const IMPULSO = 1.5
/** Fração da velocidade que o respingo mantém a cada 16 ms: menor = freia mais rápido (resistência do ar). */
const ATRITO = 0.9
/** Gravidade, em unidades do viewBox por ms²: faz o respingo descrever um arco em vez de uma reta. */
const GRAVIDADE = 0.0035
/** Tamanho da fonte do menor e do maior caractere, em unidades do viewBox (1 unidade ≈ 0,35 px numa tela de 1000 px
 *  de altura). */
const FONTE_MIN = 60
const FONTE_MAX = 150
/** Os caracteres arremessados: símbolos que qualquer dev reconhece de relance. */
const CARACTERES = ['0', '1', '{', '}', '<', '/>', '=>', ';', '()', '[]', '&&', '#', '$', '*', '!=']
/** A cada quanto tempo um caractere em voo troca, em ms, e até que fração da vida ele continua trocando. */
const TROCA_MS = 70
const EMBARALHA_ATE = 0.55
/** Resolução do teste de "está em cima da Máscara?": o PNG é lido reduzido a 1/8, o que basta para uma silhueta. */
const REDUCAO = 8

interface Gota {
  x: number
  y: number
  vx: number
  vy: number
  raio: number
  nascimento: number
  viva: boolean
  /** Só respingos: o instante da última troca de caractere. */
  ultimaTroca: number
}

function sortear() {
  return CARACTERES[Math.floor(Math.random() * CARACTERES.length)]
}

interface Pool {
  formas: SVGGraphicsElement[]
  gotas: Gota[]
  proxima: number
  vida: number
  /** Respingos voam, caem e embaralham; o rastro fica parado onde nasceu. */
  fisica: boolean
}

export interface EfeitoTinta {
  entrar(): void
  sair(): void
  destruir(): void
}

function criarPool(svg: SVGSVGElement, seletor: string, vida: number, fisica: boolean): Pool {
  const formas = [...svg.querySelectorAll<SVGGraphicsElement>(seletor)]
  const gotas = formas.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, raio: 0, nascimento: 0, viva: false, ultimaTroca: 0 }))
  return { formas, gotas, proxima: 0, vida, fisica }
}

/** Pega a próxima forma do pool, em ciclo. Se todas estiverem vivas, reaproveita a mais antiga. */
function soltar(pool: Pool, x: number, y: number, vx: number, vy: number, raio: number, agora: number) {
  const i = pool.proxima
  pool.proxima = (i + 1) % pool.gotas.length
  Object.assign(pool.gotas[i], { x, y, vx, vy, raio, nascimento: agora, viva: true, ultimaTroca: agora })
  if (pool.fisica) pool.formas[i].textContent = sortear()
}

/** Envelhece, move e desenha as gotas de um pool. Devolve quantas continuam vivas. */
function atualizar(pool: Pool, agora: number, dt: number, freio: number) {
  let vivas = 0
  for (let i = 0; i < pool.gotas.length; i++) {
    const gota = pool.gotas[i]
    const forma = pool.formas[i]
    if (!gota.viva) continue

    const idade = (agora - gota.nascimento) / pool.vida
    if (idade >= 1) {
      gota.viva = false
      if (pool.fisica) forma.textContent = ''
      else forma.setAttribute('r', '0')
      continue
    }
    vivas += 1

    // Incha rápido no começo (até 15% da vida), fica inteira e só some no último terço: uma gota não encolhe como
    // bolha enquanto voa, ela "seca" no fim.
    const escala = idade < 0.15 ? Math.sin((idade / 0.15) * (Math.PI / 2)) : idade < 0.66 ? 1 : 1 - (idade - 0.66) / 0.34

    if (!pool.fisica) {
      forma.setAttribute('cx', gota.x.toFixed(1))
      forma.setAttribute('cy', gota.y.toFixed(1))
      forma.setAttribute('r', (gota.raio * escala).toFixed(1))
      continue
    }

    // Física do respingo: o ar freia (multiplica), a gravidade puxa para baixo (soma), e a posição anda pela velocidade.
    gota.vx *= freio
    gota.vy = gota.vy * freio + GRAVIDADE * dt
    gota.x += gota.vx * dt
    gota.y += gota.vy * dt

    // Embaralha: enquanto a idade não passou de EMBARALHA_ATE, troca de caractere a cada TROCA_MS. Depois disso o
    // caractere "assenta", como uma leitura que terminou de decodificar. textContent troca o texto do <text>.
    if (idade < EMBARALHA_ATE && agora - gota.ultimaTroca > TROCA_MS) {
      forma.textContent = sortear()
      gota.ultimaTroca = agora
    }

    // O texto não encolhe (letra encolhendo parece desenho animado): ele mantém o tamanho e some pela opacidade.
    forma.setAttribute('x', gota.x.toFixed(1))
    forma.setAttribute('y', gota.y.toFixed(1))
    forma.setAttribute('font-size', gota.raio.toFixed(0))
    forma.setAttribute('opacity', Math.min(1, escala * 1.4).toFixed(2))
  }
  return vivas
}

/**
 * Lê o alfa do PNG da Máscara uma vez, num <canvas> fora da tela, e devolve uma função que responde "o ponto (x, y)
 * do viewBox está em cima da Máscara?". Enquanto a imagem carrega, a resposta é sempre não.
 */
function criarSilhueta(largura: number, altura: number) {
  const w = Math.ceil(largura / REDUCAO)
  const h = Math.ceil(altura / REDUCAO)
  let alfa: Uint8ClampedArray | null = null

  const imagem = new Image()
  imagem.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const contexto = canvas.getContext('2d', { willReadFrequently: true })
    if (!contexto) return
    contexto.drawImage(imagem, 0, 0, w, h)
    // getImageData devolve os pixels como [r, g, b, a, r, g, b, a, ...]: o alfa de cada pixel é o 4º número.
    alfa = contexto.getImageData(0, 0, w, h).data
  }
  imagem.src = mascaraPng

  return (x: number, y: number) => {
    if (!alfa) return false
    const coluna = Math.floor(x / REDUCAO)
    const linha = Math.floor(y / REDUCAO)
    if (coluna < 0 || linha < 0 || coluna >= w || linha >= h) return false
    return alfa[(linha * w + coluna) * 4 + 3] > 128
  }
}

export function criarTinta(svg: SVGSVGElement): EfeitoTinta {
  const rastro = criarPool(svg, '[data-gota]', VIDA_RASTRO_MS, false)
  const respingos = criarPool(svg, '[data-respingo]', VIDA_RESPINGO_MS, true)
  const { width, height } = svg.viewBox.baseVal
  const naSilhueta = criarSilhueta(width, height)
  // O visor é um buraco transparente no PNG (o vidro é do código), então o alfa diria "fora" bem em cima dos LEDs. A
  // área da lente vem do próprio <rect data-lente> do SVG, para não duplicar as medidas aqui.
  const lente = svg.querySelector<SVGRectElement>('[data-lente]')
  const naLente = (x: number, y: number) => {
    if (!lente) return false
    const r = { x: lente.x.baseVal.value, y: lente.y.baseVal.value, w: lente.width.baseVal.value, h: lente.height.baseVal.value }
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
  }
  const naMascara = (x: number, y: number) => naSilhueta(x, y) || naLente(x, y)
  let dentro = false
  let anterior: { x: number; y: number } | null = null

  const modulo: ModuloEfeito = {
    nome: 'tinta',
    start: usar,
    stop() {
      liberar()
      anterior = null
    },
    update(agora, dt) {
      // 1. Ponteiro na régua do viewBox. getScreenCTM leva do SVG para a tela; a inversa faz o caminho contrário.
      const matriz = svg.getScreenCTM()
      if (dentro && matriz && ponteiro.x !== null && ponteiro.y !== null) {
        const atual = new DOMPoint(ponteiro.x, ponteiro.y).matrixTransform(matriz.inverse())

        if (anterior) {
          const dx = atual.x - anterior.x
          const dy = atual.y - anterior.y
          const distancia = Math.hypot(dx, dy)

          // 2a. Rastro: uma gota a cada ESPACAMENTO ao longo do segmento anterior → atual (t vai de 0 a 1).
          const passos = Math.max(1, Math.floor(distancia / ESPACAMENTO))
          for (let i = 1; i <= passos; i++) {
            const t = i / passos
            const variacao = 0.8 + Math.random() * 0.4
            soltar(rastro, anterior.x + dx * t, anterior.y + dy * t, 0, 0, RAIO_RASTRO * variacao, agora)
          }

          // 2b. Respingos, só em cima da Máscara: a tinta sai dela, não do rosto.
          if (naMascara(atual.x, atual.y)) {
            const quantos = Math.floor(distancia * RESPINGOS_POR_UNIDADE + Math.random())
            const vx = (dx / Math.max(dt, 1)) * IMPULSO
            const vy = (dy / Math.max(dt, 1)) * IMPULSO
            for (let i = 0; i < quantos; i++) {
              // Desvio de ângulo aleatório: o leque de respingos em volta da direção do movimento.
              const angulo = (Math.random() - 0.5) * 0.9
              const cos = Math.cos(angulo)
              const sin = Math.sin(angulo)
              // Math.random() ** 3 concentra os valores perto de 0: muitas gotas minúsculas e poucas grandes, como num
              // respingo real. E as pequenas voam mais rápido que as grandes.
              const tamanho = Math.random() ** 3
              const raio = FONTE_MIN + tamanho * (FONTE_MAX - FONTE_MIN)
              const forca = (0.7 + Math.random() * 0.6) * (1.3 - tamanho * 0.6)
              soltar(respingos, atual.x, atual.y, (vx * cos - vy * sin) * forca, (vx * sin + vy * cos) * forca, raio, agora)
            }
          }
        }
        anterior = { x: atual.x, y: atual.y }
      }

      // 3 e 4. Move e desenha. O atrito é elevado a dt/16 para frear igual em 60 Hz e em 144 Hz.
      const freio = Math.pow(ATRITO, dt / 16)
      const vivas = atualizar(rastro, agora, dt, freio) + atualizar(respingos, agora, dt, freio)

      // Ponteiro fora e nenhuma gota viva: nada mais para animar, o módulo sai e o laço para.
      if (!dentro && vivas === 0) remover(modulo)
    },
  }

  return {
    entrar() {
      dentro = true
      adicionar(modulo)
    },
    sair() {
      dentro = false
      anterior = null
    },
    destruir() {
      remover(modulo)
    },
  }
}
