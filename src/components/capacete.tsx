import { useEffect, useId, useRef } from 'react'
import { motion, useMotionValueEvent, type MotionValue } from 'motion/react'
import fotoCapacete from '../../photos/abertura-capacete.webp'

/**
 * Capacete: o que fica por cima do rosto na Abertura. Um SVG só, nas coordenadas da foto (1920 × 1080), com:
 *   1. o esqueleto: o contorno do capacete e uma malha de triângulos em linhas finas de neon, com uma onda de luz
 *      que o varre de cima para baixo. É o convite (e, parado, o próprio capacete se revela sozinho de vez em quando);
 *   2. a foto do capacete, revelada por um RASTRO LÍQUIDO que segue o ponteiro, como o rastro de luz dos carros na
 *      pista. Ela é recortada pelo casco (clipPath), então nunca aparece fora da cabeça;
 *   3. os respingos: gotas de neon que jorram do capacete na direção do gesto, como riscos de luz.
 *
 * O rastro tem as três coisas que um círculo preso ao cursor não tem:
 *   - memória: cada gota vive VIDA_MS (cresce rápido, depois encolhe até sumir), então o rastro se desfaz atrás do
 *     ponteiro em vez de existir só onde ele está agora;
 *   - inércia: as gotas nascem num "seguidor" que corre atrás do ponteiro com um atraso (SEGUIR_MS). Num movimento
 *     rápido, o rastro se estica;
 *   - borda orgânica: o filtro "líquido" funde as gotas vizinhas numa mancha só e deforma a borda com um ruído.
 *
 * preserveAspectRatio "xMidYMid slice" é o object-fit: cover do SVG: ele cobre o palco do mesmo jeito que a foto do
 * rosto, então cada coordenada abaixo cai no mesmo pixel da foto em qualquer tela.
 */

/** O casco, de fora: da base da queixeira (um pouco abaixo do queixo), subindo pela esquerda, pelo topo, e descendo pela
 *  direita. Traçado por cima de photos/abertura-capacete.webp. Também é o recorte da revelação. */
const CASCO =
  'M 960 600 C 915 600 878 588 855 565 C 830 540 815 505 808 470 C 799 425 796 365 800 300 C 806 230 875 171 960 171 ' +
  'C 1045 171 1114 230 1120 300 C 1124 365 1121 425 1112 470 C 1105 505 1090 540 1065 565 C 1042 588 1005 600 960 600 Z'

/** O esqueleto: o casco, a viseira (borda de cima quase reta, a de baixo arredondada) e as duas faixas, no topo e na
 *  queixeira. */
const ESQUELETO = [
  CASCO,
  'M 800 317.5 Q 960 307.5 1122.5 317.5 L 1120 415 C 1115 452 1070 474 960 477 C 850 474 805 452 800 415 Z',
  'M 905 180 L 901 317.5',
  'M 1015 185 L 1017.5 317.5',
  'M 902.5 505 L 903 580',
  'M 1012.5 505 L 1012 580',
]

/** A malha do esqueleto: pontos sobre um elipsoide do tamanho da cabeça (centro e raios em unidades da foto), em
 *  LINHAS paralelos e COLUNAS meridianos, como um globo visto de frente. */
const MALHA = { cx: 960, cy: 388, rx: 165, ry: 220, linhas: 12, colunas: 14 }

/** Gera a malha como um único caminho SVG ("M x y L x y" por aresta). Cada ponto é a projeção de um ponto do
 *  elipsoide: com latitude `lat` (de cima a baixo) e longitude `lon` (da esquerda à direita, só a metade da frente),
 *  x = cx + rx·cos(lat)·sin(lon) e y = cy − ry·sin(lat). Cada quadrado da grade vira dois triângulos: as arestas
 *  horizontal e vertical, mais uma diagonal, que alterna de lado para a malha não parecer uma grade de papel. */
function gerarMalha() {
  const { cx, cy, rx, ry, linhas, colunas } = MALHA
  const ponto = (i: number, j: number) => {
    const lat = (Math.PI / 2) * (1 - (2 * i) / linhas) * 0.97
    const lon = (Math.PI / 2) * ((2 * j) / colunas - 1) * 0.97
    return `${(cx + rx * Math.cos(lat) * Math.sin(lon)).toFixed(1)} ${(cy - ry * Math.sin(lat)).toFixed(1)}`
  }
  const arestas: string[] = []
  for (let i = 0; i <= linhas; i++) {
    for (let j = 0; j <= colunas; j++) {
      if (j < colunas) arestas.push(`M ${ponto(i, j)} L ${ponto(i, j + 1)}`)
      if (i < linhas) arestas.push(`M ${ponto(i, j)} L ${ponto(i + 1, j)}`)
      if (i < linhas && j < colunas)
        arestas.push((i + j) % 2 ? `M ${ponto(i, j)} L ${ponto(i + 1, j + 1)}` : `M ${ponto(i, j + 1)} L ${ponto(i + 1, j)}`)
    }
  }
  return arestas.join(' ')
}
/** Calculada uma vez, quando o arquivo carrega: a malha não muda. */
const MALHA_D = gerarMalha()

/** A demonstração: sem mexer o mouse (nem tocar) por OCIOSO_MS, um gesto "fantasma" atravessa o capacete em
 *  DEMO_MS, revelando-o como o rastro de verdade; depois espera de novo. */
const OCIOSO_MS = 3500
const DEMO_MS = 1100
/** O caminho do gesto fantasma: uma curva de Bézier cúbica (4 pontos de controle) da têmpora esquerda até o lado
 *  direito da queixeira, passando pela viseira. */
const DEMO_CURVA = [
  { x: 845, y: 285 },
  { x: 935, y: 215 },
  { x: 1000, y: 470 },
  { x: 1085, y: 430 },
]

/** Quantas gotas existem ao mesmo tempo (o pool reaproveitado em ciclo). */
const GOTAS = 110
/** Vida de uma gota, em ms: o tempo que o rastro leva para se desfazer. */
const VIDA_MS = 1300
/** Raio de uma gota, em unidades da foto (≈ px numa tela de 1920 de largura). */
const RAIO = 58
/** Distância entre duas gotas ao longo do caminho: menor = rastro mais contínuo. */
const ESPACAMENTO = 12
/** Com o ponteiro parado, uma gota nova a cada tantos ms: uma mancha pequena continua acesa sob o cursor. */
const PARADO_MS = 90
/** No toque (celular): quantas gotas formam o anel em volta do dedo, a que distância do centro (fração do RAIO), e
 *  quantos respingos saem dele. */
const TOQUE_GOTAS = 8
const TOQUE_ANEL = 0.75
const TOQUE_RESPINGOS = 14
/** O atraso do seguidor (constante de tempo, em ms): maior = mais inércia. */
const SEGUIR_MS = 60
/** Os respingos: quantos podem existir ao mesmo tempo, e quantos nascem por unidade andada (gesto mais rápido =
 *  mais respingos). */
const RESPINGOS = 50
const RESPINGOS_POR_UNIDADE = 0.045
/** Vida de um respingo, em ms (cada um varia ±35% em torno disso). */
const VIDA_RESPINGO_MS = 650
/** Quanto da velocidade do gesto o respingo herda. */
const IMPULSO = 2
/** O arremesso para fora: a velocidade mínima e máxima (unidades por ms) com que a gota se solta da mancha, na
 *  direção oposta ao centro dela. É o que faz até um gesto lento respingar para fora. */
const ARREMESSO_MIN = 0.35
const ARREMESSO_MAX = 0.9
/** Fração da velocidade mantida a cada 16 ms (o ar freia) e a gravidade, em unidades por ms². */
const ATRITO = 0.95
const GRAVIDADE = 0.0018
/** Comprimento do risco: a distância que o respingo andaria em tantos ms. É o "tempo de exposição" da foto. */
const EXPOSICAO_MS = 22

/** A área do capacete com folga: os filtros só calculam aqui dentro, e não na foto inteira (é bem mais barato). */
const AREA = { x: 740, y: 120, width: 440, height: 540 }

export default function Capacete({ opacidade }: { opacidade: MotionValue<number> }) {
  const svgRef = useRef<SVGSVGElement>(null)
  // useId gera um id único por instância; ids de filtro, máscara e recorte são globais no documento. Os caracteres
  // que o React põe no id quebram o url(#...), então ficamos só com letras, números, - e _.
  const id = useId().replace(/[^\w-]/g, '')
  const cabeca = `cabeca-${id}`
  const liquido = `liquido-${id}`
  const brilho = `brilho-${id}`
  const rastro = `rastro-${id}`
  const gotas = `gotas-${id}`
  const varredura = `varredura-${id}`
  const faixa = `faixa-${id}`
  const brilhoRespingo = `brilho-respingo-${id}`

  // Invisível = desligado. Com a opacidade em 0 (o visitante rolou), o navegador ainda animaria a onda e recalcularia
  // o filtro de brilho a cada quadro, sem ninguém ver. data-oculto liga, no CSS, visibility: hidden (nada é pintado
  // nem filtrado) e pausa a animação. toggleAttribute põe o atributo se o segundo argumento é true e tira se é false.
  const ocultar = (v: number) => svgRef.current?.toggleAttribute('data-oculto', v <= 0.001)
  useMotionValueEvent(opacidade, 'change', ocultar)
  useEffect(() => {
    svgRef.current?.toggleAttribute('data-oculto', opacidade.get() <= 0.001)
  }, [opacidade])

  useEffect(() => {
    const svg = svgRef.current
    // O ponteiro é ouvido no palco inteiro (o SVG não recebe eventos: pointer-events: none, para não roubar os
    // cliques dos atalhos).
    const palco = svg?.closest<HTMLElement>('.abertura__palco')
    if (!svg || !palco) return

    const formas = [...svg.querySelectorAll<SVGCircleElement>('[data-gota]')]
    const riscos = [...svg.querySelectorAll<SVGLineElement>('[data-respingo]')]
    const respingos = riscos.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, espessura: 0, nascimento: -Infinity, vida: 1, desenhado: false }))
    let proximoRespingo = 0
    // O contorno do casco (o primeiro caminho do esqueleto): isPointInFill responde se um ponto está dentro dele, pela
    // geometria, mesmo com fill: none. Os respingos só nascem dentro da cabeça.
    const casco = svg.querySelector<SVGPathElement>('.capacete__trilho')
    const pool = formas.map(() => ({ x: 0, y: 0, raio: 0, nascimento: -Infinity, desenhada: false }))
    let proxima = 0
    let alvo: { x: number; y: number } | null = null
    let seguidor: { x: number; y: number } | null = null
    let ultimaGota = 0
    let ultimo = 0
    let quadro = 0
    // A demonstração: quando começou o gesto fantasma (null = não há), e quando houve o último sinal do visitante.
    let demo: number | null = null
    let ultimaAtividade = performance.now()
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    /** Da tela para as coordenadas da foto. getScreenCTM é a matriz que leva do SVG para a tela (já com o "slice");
     *  a inversa faz o caminho contrário. */
    const naFoto = (x: number, y: number) => {
      const matriz = svg.getScreenCTM()
      if (!matriz) return null
      const p = new DOMPoint(x, y).matrixTransform(matriz.inverse())
      return { x: p.x, y: p.y }
    }

    /** Pega a próxima gota do pool, em ciclo. Se todas estiverem vivas, reaproveita a mais antiga. */
    const soltar = (x: number, y: number, agora: number) => {
      const gota = pool[proxima]
      proxima = (proxima + 1) % pool.length
      gota.x = x
      gota.y = y
      gota.raio = RAIO * (0.85 + Math.random() * 0.3)
      gota.nascimento = agora
      ultimaGota = agora
    }

    /** Um respingo nasce perto do seguidor e sai na direção do gesto (vx, vy, em unidades por ms), num leque. */
    const jorrar = (x: number, y: number, vx: number, vy: number, agora: number) => {
      const r = respingos[proximoRespingo]
      proximoRespingo = (proximoRespingo + 1) % respingos.length
      // O leque: um desvio de ângulo aleatório (até ±0,45 rad) em volta da direção do movimento.
      const angulo = (Math.random() - 0.5) * 0.9
      const cos = Math.cos(angulo)
      const sin = Math.sin(angulo)
      // Math.random() ** 3 concentra os valores perto de 0: muitas gotas pequenas e poucas grandes, e as pequenas
      // voam mais rápido, como num respingo de verdade.
      const tamanho = Math.random() ** 3
      const forca = IMPULSO * (0.6 + Math.random() * 0.8) * (1.3 - tamanho * 0.6)
      // Nasce na borda da mancha, não no centro: um ponto aleatório dentro do raio da gota.
      const giro = Math.random() * Math.PI * 2
      const distancia = RAIO * (0.4 + Math.random() * 0.5)
      r.x = x + Math.cos(giro) * distancia
      r.y = y + Math.sin(giro) * distancia
      // Velocidade = a do gesto (girada pelo leque) + o arremesso para fora, na direção do ponto onde nasceu.
      const arremesso = ARREMESSO_MIN + Math.random() * (ARREMESSO_MAX - ARREMESSO_MIN)
      r.vx = (vx * cos - vy * sin) * forca + Math.cos(giro) * arremesso
      r.vy = (vx * sin + vy * cos) * forca + Math.sin(giro) * arremesso
      r.espessura = 1.5 + tamanho * 4.5
      r.nascimento = agora
      r.vida = VIDA_RESPINGO_MS * (0.65 + Math.random() * 0.7)
    }

    // O laço de animação: requestAnimationFrame chama `passo` uma vez por quadro de tela. Ele só roda enquanto há
    // ponteiro ou gota viva; parado, não gasta nada.
    const passo = (agora: number) => {
      const dt = ultimo ? Math.min(agora - ultimo, 50) : 16
      ultimo = agora

      // O gesto fantasma faz o papel do ponteiro: em cada quadro, o alvo é o ponto da curva no instante t. A
      // suavização (1 − cos)/2 faz ele acelerar no começo e frear no fim, como uma mão.
      if (demo !== null) {
        const t = (agora - demo) / DEMO_MS
        if (t >= 1) {
          demo = null
          alvo = null
          seguidor = null
          ultimaAtividade = agora
        } else {
          const s = (1 - Math.cos(t * Math.PI)) / 2
          const [a, b, c, d] = DEMO_CURVA
          const u = 1 - s
          // Bézier cúbica: a média ponderada dos 4 pontos, com pesos u³, 3u²s, 3us² e s³.
          alvo = {
            x: u ** 3 * a.x + 3 * u * u * s * b.x + 3 * u * s * s * c.x + s ** 3 * d.x,
            y: u ** 3 * a.y + 3 * u * u * s * b.y + 3 * u * s * s * c.y + s ** 3 * d.y,
          }
        }
      }

      if (alvo) {
        if (!seguidor) seguidor = { ...alvo }
        // Inércia: o seguidor anda uma fração do caminho até o alvo a cada quadro. 1 - e^(-dt/τ) faz essa fração
        // depender do tempo, e não do quadro: o atraso é o mesmo numa tela de 60 Hz ou de 144 Hz.
        const k = 1 - Math.exp(-dt / SEGUIR_MS)
        const nx = seguidor.x + (alvo.x - seguidor.x) * k
        const ny = seguidor.y + (alvo.y - seguidor.y) * k
        // Memória: uma gota a cada ESPACAMENTO ao longo do trecho andado neste quadro (sem buracos num movimento
        // rápido); parado, uma gota a cada PARADO_MS.
        const passos = Math.floor(Math.hypot(nx - seguidor.x, ny - seguidor.y) / ESPACAMENTO)
        for (let i = 1; i <= passos; i++) {
          const t = i / passos
          soltar(seguidor.x + (nx - seguidor.x) * t, seguidor.y + (ny - seguidor.y) * t, agora)
        }
        if (passos === 0 && agora - ultimaGota > PARADO_MS) soltar(nx, ny, agora)

        // Respingos: só com o seguidor dentro do casco, e tantos quanto o trecho andado pede (com Math.random() para
        // um gesto lento ainda soltar um de vez em quando). A velocidade do gesto vem do trecho dividido pelo tempo.
        const andado = Math.hypot(nx - seguidor.x, ny - seguidor.y)
        if (casco && andado > 0.5 && casco.isPointInFill(new DOMPoint(nx, ny))) {
          const quantos = Math.floor(andado * RESPINGOS_POR_UNIDADE + Math.random())
          const vx = (nx - seguidor.x) / dt
          const vy = (ny - seguidor.y) / dt
          for (let i = 0; i < quantos; i++) jorrar(nx, ny, vx, vy, agora)
        }
        seguidor = { x: nx, y: ny }
      }

      // Cada gota: incha rápido até 12% da vida e depois encolhe, mais devagar no começo e mais rápido no fim
      // (1 - t²): o rastro "seca" das bordas para dentro.
      let vivas = 0
      for (let i = 0; i < pool.length; i++) {
        const gota = pool[i]
        const idade = (agora - gota.nascimento) / VIDA_MS
        if (idade >= 1) {
          if (gota.desenhada) {
            formas[i].setAttribute('r', '0')
            gota.desenhada = false
          }
          continue
        }
        vivas += 1
        const escala = idade < 0.12 ? Math.sin((idade / 0.12) * (Math.PI / 2)) : 1 - ((idade - 0.12) / 0.88) ** 2
        formas[i].setAttribute('cx', gota.x.toFixed(1))
        formas[i].setAttribute('cy', gota.y.toFixed(1))
        formas[i].setAttribute('r', (gota.raio * escala).toFixed(1))
        gota.desenhada = true
      }

      // Os respingos: o ar freia (multiplica a velocidade) e a gravidade puxa para baixo (soma), e a posição anda
      // pela velocidade. O atrito é elevado a dt/16 para frear igual em qualquer taxa de quadros.
      const freio = Math.pow(ATRITO, dt / 16)
      for (let i = 0; i < respingos.length; i++) {
        const r = respingos[i]
        const idade = (agora - r.nascimento) / r.vida
        if (idade >= 1) {
          if (r.desenhado) {
            riscos[i].setAttribute('opacity', '0')
            r.desenhado = false
          }
          continue
        }
        vivas += 1
        r.vx *= freio
        r.vy = r.vy * freio + GRAVIDADE * dt
        r.x += r.vx * dt
        r.y += r.vy * dt
        // Luz em movimento vira risco: a cauda fica onde o respingo estava EXPOSICAO_MS atrás. Rápido = risco longo;
        // freando, o risco encurta até virar um ponto. A gota "seca": afina e apaga no fim da vida.
        const linha = riscos[i]
        linha.setAttribute('x1', r.x.toFixed(1))
        linha.setAttribute('y1', r.y.toFixed(1))
        linha.setAttribute('x2', (r.x - r.vx * EXPOSICAO_MS).toFixed(1))
        linha.setAttribute('y2', (r.y - r.vy * EXPOSICAO_MS).toFixed(1))
        linha.setAttribute('stroke-width', (r.espessura * (1 - idade * 0.6)).toFixed(2))
        linha.setAttribute('opacity', (idade < 0.7 ? 1 : 1 - (idade - 0.7) / 0.3).toFixed(2))
        r.desenhado = true
      }

      if (alvo || vivas > 0 || demo !== null) quadro = requestAnimationFrame(passo)
      else {
        quadro = 0
        ultimo = 0
      }
    }

    const mover = (e: PointerEvent) => {
      // Um movimento de verdade sempre vence o gesto fantasma.
      ultimaAtividade = performance.now()
      demo = null
      alvo = naFoto(e.clientX, e.clientY)
      if (!quadro) quadro = requestAnimationFrame(passo)
    }
    const sair = () => {
      alvo = null
      seguidor = null
      ultimaAtividade = performance.now()
    }

    // De meio em meio segundo: se o visitante está parado há OCIOSO_MS, o capacete está visível (topo da página) e a
    // aba está aberta, começa um gesto fantasma. Quem pediu menos movimento ao sistema não recebe a demonstração.
    const vigia = window.setInterval(() => {
      const agora = performance.now()
      if (reduzido || demo !== null || document.hidden || opacidade.get() < 0.5) return
      if (agora - ultimaAtividade < OCIOSO_MS) return
      demo = agora
      seguidor = null
      if (!quadro) quadro = requestAnimationFrame(passo)
    }, 500)

    // O toque (celular, caneta): um toque rápido não gera pointermove, e arrastar o dedo vira rolagem da página (o
    // navegador cancela o ponteiro). Então o toque é um evento próprio: um respingo de uma vez, no ponto tocado. Uma
    // gota no centro e um anel em volta revelam uma área do capacete, e respingos saem para todos os lados (sem
    // velocidade de gesto, só o arremesso para fora). Depois ele se desfaz sozinho, como o rastro. Sem
    // preventDefault: começar a rolar em cima do rosto continua funcionando.
    const tocar = (e: PointerEvent) => {
      ultimaAtividade = performance.now()
      if (e.pointerType === 'mouse') return
      demo = null
      const ponto = naFoto(e.clientX, e.clientY)
      if (!ponto || !casco?.isPointInFill(new DOMPoint(ponto.x, ponto.y))) return
      // performance.now() e o tempo que o requestAnimationFrame passa ao laço vêm do mesmo relógio.
      const agora = performance.now()
      soltar(ponto.x, ponto.y, agora)
      for (let i = 0; i < TOQUE_GOTAS; i++) {
        const angulo = (i / TOQUE_GOTAS) * Math.PI * 2
        soltar(ponto.x + Math.cos(angulo) * RAIO * TOQUE_ANEL, ponto.y + Math.sin(angulo) * RAIO * TOQUE_ANEL, agora)
      }
      for (let i = 0; i < TOQUE_RESPINGOS; i++) jorrar(ponto.x, ponto.y, 0, 0, agora)
      if (!quadro) quadro = requestAnimationFrame(passo)
    }

    palco.addEventListener('pointermove', mover)
    palco.addEventListener('pointerleave', sair)
    palco.addEventListener('pointercancel', sair)
    palco.addEventListener('pointerdown', tocar)
    // A limpeza: roda quando a Abertura sai da página, para nada ficar escutando ou animando sem dono.
    return () => {
      palco.removeEventListener('pointermove', mover)
      palco.removeEventListener('pointerleave', sair)
      palco.removeEventListener('pointercancel', sair)
      palco.removeEventListener('pointerdown', tocar)
      window.clearInterval(vigia)
      cancelAnimationFrame(quadro)
    }
  }, [opacidade])

  return (
    <motion.svg
      ref={svgRef}
      className="capacete"
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ opacity: opacidade }}
    >
      <defs>
        <clipPath id={cabeca}>
          <path d={CASCO} />
        </clipPath>

        {/* Líquido: transforma gotas soltas numa mancha só.
            1. feGaussianBlur borra as gotas: vizinhas se misturam num borrão;
            2. feColorMatrix mexe só no alfa (última linha): alfa × 24 − 10. Onde o borrão é fraco vira 0, onde é forte
               vira 1: a borda fica dura de novo, mas agora as gotas que se tocavam estão fundidas (o truque "gooey");
            3. feTurbulence gera um ruído e feDisplacementMap empurra cada pixel conforme ele: a borda deixa de ser
               redonda e fica irregular, como líquido.
            userSpaceOnUse + AREA: o filtro só calcula na região do capacete. */}
        <filter id={liquido} filterUnits="userSpaceOnUse" {...AREA} colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="borrao" />
          <feColorMatrix in="borrao" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="poca" />
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="ruido" />
          <feDisplacementMap in="poca" in2="ruido" scale="16" xChannelSelector="R" yChannelSelector="G" />
        </filter>

        {/* O brilho dos respingos, numa região maior (eles voam para fora da cabeça). O halo é tingido de azul: o
            borrão do alfa (SourceAlpha) vira o molde, e feFlood + feComposite "in" pintam esse molde de azul. Assim o
            núcleo fica quase branco e a luz em volta é azul neon, como num tubo de neon de verdade. */}
        <filter id={brilhoRespingo} filterUnits="userSpaceOnUse" x="500" y="0" width="920" height="1080" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="curtoAlfa" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="8" result="largoAlfa" />
          <feFlood floodColor="#2d8cff" />
          <feComposite in2="largoAlfa" operator="in" result="largo" />
          <feFlood floodColor="#6fc0ff" />
          <feComposite in2="curtoAlfa" operator="in" result="curto" />
          <feMerge>
            <feMergeNode in="largo" />
            <feMergeNode in="largo" />
            <feMergeNode in="curto" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* O brilho do esqueleto: o neon das linhas. Um halo largo e um curto por baixo do traço. */}
        <filter id={brilho} filterUnits="userSpaceOnUse" {...AREA} colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="curto" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="largo" />
          <feMerge>
            <feMergeNode in="largo" />
            <feMergeNode in="curto" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* A onda: uma faixa com degradê vertical (transparente → branco → transparente) que desce pelo capacete em
            loop (a animação está no CSS). Como máscara, ela mostra a cópia brilhante do esqueleto só onde passa. */}
        <linearGradient id={faixa} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={varredura} maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
          <rect className="capacete__faixa" x="700" y="0" width="520" height="170" fill={`url(#${faixa})`} />
        </mask>

        {/* O rastro: máscara de luminância. Sem nada = preto = esconde a foto do capacete; as gotas são brancas =
            mostram. O pool começa com r=0 (invisível) e o efeito acima move e redimensiona cada gota. */}
        <mask id={rastro} maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
          <g fill="#ffffff" filter={`url(#${liquido})`}>
            <g id={gotas}>
              {Array.from({ length: GOTAS }, (_, i) => (
                <circle key={i} data-gota="" cx="0" cy="0" r="0" />
              ))}
            </g>
          </g>
        </mask>
      </defs>

      {/* 1. O esqueleto, em duas camadas iguais: a base, sempre visível e fraca; e a onda, mais forte, que só aparece
          onde a faixa da máscara passa. A malha é recortada pelo casco. O contorno é o primeiro trilho: o efeito o
          usa (isPointInFill) para saber se um ponto está dentro da cabeça. */}
      <g className="capacete__esqueleto" filter={`url(#${brilho})`}>
        <g className="capacete__base">
          {ESQUELETO.map((d) => (
            <path key={d} className="capacete__trilho" d={d} />
          ))}
          <path className="capacete__malha" d={MALHA_D} clipPath={`url(#${cabeca})`} />
        </g>
        <g className="capacete__onda" mask={`url(#${varredura})`}>
          {ESQUELETO.map((d) => (
            <path key={d} d={d} />
          ))}
          <path className="capacete__malha" d={MALHA_D} clipPath={`url(#${cabeca})`} />
        </g>
      </g>

      {/* 2. Recortada pelo casco: nada aparece fora da cabeça. A foto cobre o esqueleto onde o rastro a revela. */}
      <g clipPath={`url(#${cabeca})`}>
        <image href={fotoCapacete} width="1920" height="1080" mask={`url(#${rastro})`} />
      </g>

      {/* 3. Os respingos: por cima de tudo e SEM o recorte da cabeça, porque eles voam para fora dela. Cada um é um
          risco (<line>) com ponta redonda, de centro quase branco; o filtro dá o halo azul. */}
      <g className="capacete__respingos" filter={`url(#${brilhoRespingo})`}>
        {Array.from({ length: RESPINGOS }, (_, i) => (
          <line key={i} data-respingo="" x1="0" y1="0" x2="0" y2="0" opacity="0" />
        ))}
      </g>
    </motion.svg>
  )
}
