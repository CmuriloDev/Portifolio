import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import './rastro-de-luz.css'

/**
 * Rastro de luz: uma moto de luz atravessa a página inteira enquanto o visitante rola, deixando um rastro neon.
 *
 * Como funciona, em quatro passos:
 *
 * 1. MEDIR. O rastro envolve os Capítulos (children). Medimos onde cada Capítulo começa e montamos um caminho só com
 *    curvas de 90° (motos de luz não fazem curva redonda): desce pela margem esquerda, na emenda entre dois
 *    Capítulos vira e cruza a tela, desce pela margem direita, vira de novo... em zigue-zague até o fim.
 *    As curvas ficam nas emendas para o feixe nunca passar por cima de texto.
 *
 * 2. MAPEAR O SCROLL. A "linha de leitura" é um ponto a 60% da altura da tela. Queremos que a cabeça da moto fique
 *    sempre perto dela. Nos trechos verticais isso é fácil (1 px de scroll = 1 px de caminho), mas um trecho
 *    horizontal não tem altura nenhuma: a moto o atravessaria num único pixel de scroll. Por isso cada curva ganha
 *    uma "janela" de scroll (JANELA px) dentro da qual a moto cruza a tela. O resultado é uma tabela de pontos
 *    (scroll → comprimento do caminho), e entre dois pontos fazemos interpolação linear.
 *
 * 3. ANIMAR. Esse comprimento vira um MotionValue suavizado por mola (useSpring). Dele saem:
 *      - pathLength dos traços (o Motion desenha o caminho só até ali, via stroke-dasharray);
 *      - x, y e rotate da cabeça da moto, calculados pela geometria dos segmentos;
 *      - o brilho de cada curva e a onda de choque quando a moto passa por ela.
 *
 * 4. RESPEITAR. Quem pede movimento reduzido vê o caminho inteiro, parado, sem a moto.
 *
 * ADR 0001: tudo aqui é do Motion (o scroll é a fonte, motion values são o meio). Nenhum laço rAF escreve nestes
 * elementos, então não há dono duplicado do transform.
 */

/** Quantos px de scroll a moto leva para cruzar a tela numa curva. Maior = travessia mais lenta. */
const JANELA = 260
/** As medidas da moto, em px: comprimento total, raio da roda e distância de cada roda até o centro. */
/** A moto é desenhada com 124 unidades de comprimento e ampliada por ESCALA na tela. */
const ESCALA = 1
const MOTO_DESENHO = 124
/** O comprimento real da moto na tela, em px: é o que o rastro e o scroll usam. */
const MOTO = MOTO_DESENHO * ESCALA
const RODA = 19
const RODA_X = 38
/** O raio da carenagem em volta de cada roda (a roda + a borda do casco). Encosta no chão: RODA_Y + CASCO = 0. */
const CASCO = 24
const RODA_Y = -CASCO

/** O contorno da carenagem: arco em volta da roda de trás → topo com o banco rebaixado e o "tanque" subindo →
 *  arco em volta da roda da frente, até o chão → barriga, que sobe entre as rodas → fecha.
 *  O comando A (arco) desenha um pedaço de círculo: "A raio raio 0 0 1 destino" (o último 1 = sentido horário). */
const CASCO_D = `M ${-62} ${-24}
  A 24 24 0 0 1 ${-38} ${-48}
  C ${-26} ${-48}, ${-22} ${-42}, ${-10} ${-42}
  L ${2} ${-42}
  C ${10} ${-42}, ${14} ${-48}, ${26} ${-48}
  L ${38} ${-48}
  A 24 24 0 0 1 ${62} ${-24}
  A 24 24 0 0 1 ${38} 0
  C ${26} 0, ${20} ${-11}, ${8} ${-11}
  L ${-8} ${-11}
  C ${-20} ${-11}, ${-26} 0, ${-38} 0
  A 24 24 0 0 1 ${-62} ${-24}
  Z`

/** Para onde a moto aponta. Ela é desenhada de lado, olhando para a direita, então:
 *  - para a direita (0°): como está;
 *  - para a esquerda (180°): espelhada (scale -1, 1); girar 180° a deixaria de cabeça para baixo;
 *  - para baixo (90°): girada 90°. Depois do giro o "teto" da moto aponta para a direita; na margem direita da página
 *    espelhamos (scale 1, -1, antes do giro) para o corpo ficar virado para dentro da tela, e não cortado na borda. */
function orientacao(angulo: number, naEsquerda: boolean) {
  if (Math.abs(angulo) < 1) return ''
  if (Math.abs(Math.abs(angulo) - 180) < 1) return 'scale(-1 1)'
  return naEsquerda ? 'rotate(90)' : 'rotate(90) scale(1 -1)'
}

/** O comprimento máximo do feixe quente atrás da moto, em px. */
const CAUDA = 160
/** Onde fica a linha de leitura, em fração da altura da tela. */
const LEITURA = 0.6

interface Segmento {
  x1: number
  y1: number
  x2: number
  y2: number
  /** Comprimento acumulado no início do segmento. */
  inicio: number
  comprimento: number
}

interface Geometria {
  largura: number
  altura: number
  d: string
  segmentos: Segmento[]
  total: number
  /** As curvas: ponto e comprimento em que a moto passa por elas. */
  curvas: { x: number; y: number; em: number }[]
  /** A tabela do passo 2: scroll (relativo ao topo do rastro) → comprimento. */
  entrada: number[]
  saida: number[]
}

/** Passo 1: monta o caminho a partir das posições dos Capítulos. */
function medir(raiz: HTMLElement): Geometria | null {
  const largura = raiz.clientWidth
  const altura = raiz.scrollHeight
  const capitulos = [...raiz.querySelectorAll<HTMLElement>(':scope > .rastro__conteudo > section')]
  if (capitulos.length === 0 || largura === 0) return null

  // As margens: o feixe corre no meio do respiro lateral dos Capítulos.
  const margem = Math.max(10, Math.min(largura * 0.03, 48))
  const xs = [margem, largura - margem]

  // Os vértices: começa no topo, à esquerda; em cada emenda vira para o outro lado.
  const pontos: { x: number; y: number }[] = [{ x: xs[0], y: 0 }]
  let lado = 0
  for (const cap of capitulos.slice(1)) {
    const y = cap.offsetTop
    pontos.push({ x: xs[lado], y })
    lado = 1 - lado
    pontos.push({ x: xs[lado], y })
  }
  // O alcance: o scroll máximo da página leva a linha de leitura só até (altura - 40% da tela), e não até o fim do
  // rastro. Tudo o que o caminho precisa fazer tem de caber antes disso, senão a moto nunca chega.
  const alcance = altura - innerHeight * (1 - LEITURA)

  // O fim: a última reta desce até o meio do último Capítulo, onde (no futuro) fica o Portal. Mas nunca abaixo do
  // alcance menos a janela da travessia final, para a chegada ao centro caber no scroll que existe.
  // O fim fica 90 px abaixo do conteúdo do último Capítulo (o último filho dele), onde a reta final não cruza texto.
  // Ele pode ficar abaixo do alcance da linha de leitura: a tabela do passo 2 encaixa a chegada no scroll que existe.
  const ultimo = capitulos[capitulos.length - 1]
  const conteudo = ultimo.lastElementChild as HTMLElement | null
  const fimDoConteudo = conteudo ? conteudo.offsetTop + conteudo.offsetHeight : ultimo.offsetHeight * 0.6
  const yFim = Math.min(ultimo.offsetTop + fimDoConteudo + 90, altura - 30)
  pontos.push({ x: xs[lado], y: yFim })
  pontos.push({ x: largura / 2, y: yFim })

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
    // exatamente no alcance, ou seja, quando o scroll acaba. Assim a moto chega à ponta sem a página precisar crescer.
    if (s === ultimoSegmento) antes = Math.min(antes, alcance - JANELA)
    antes = Math.max(antes, entrada[entrada.length - 1] + 1)
    if (s === ultimoSegmento) {
      // Na chegada, o comprimento vai até total + MOTO: o rastro aceso termina na traseira da moto
      // (comprimento - MOTO), então só assim a linha se completa até a ponta, com a moto estacionada nela.
      entrada.push(antes, Math.max(antes + 1, alcance))
      saida.push(s.inicio, total + MOTO)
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
function interpolar(v: number, entrada: number[], saida: number[]) {
  if (v <= entrada[0]) return saida[0]
  for (let i = 1; i < entrada.length; i++) {
    if (v <= entrada[i]) {
      const t = (v - entrada[i - 1]) / (entrada[i] - entrada[i - 1])
      return saida[i - 1] + t * (saida[i] - saida[i - 1])
    }
  }
  return saida[saida.length - 1]
}

/** O ponto do caminho a um dado comprimento, e para onde a moto aponta ali (em graus). */
function pontoEm(geo: Geometria, comprimento: number) {
  const s =
    geo.segmentos.find((seg) => comprimento <= seg.inicio + seg.comprimento) ?? geo.segmentos[geo.segmentos.length - 1]
  const t = s.comprimento === 0 ? 0 : Math.min(1, Math.max(0, (comprimento - s.inicio) / s.comprimento))
  return {
    x: s.x1 + (s.x2 - s.x1) * t,
    y: s.y1 + (s.y2 - s.y1) * t,
    angulo: (Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180) / Math.PI,
  }
}

export default function RastroDeLuz({ children }: { children: ReactNode }) {
  const raizRef = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<Geometria | null>(null)
  const reduzido = useReducedMotion()

  // useLayoutEffect mede antes da pintura, e o ResizeObserver mede de novo sempre que o tamanho do rastro muda
  // (janela redimensionada, fonte carregada, imagem que terminou de chegar...).
  useLayoutEffect(() => {
    const raiz = raizRef.current
    if (!raiz) return
    const remedir = () => setGeo(medir(raiz))
    const observador = new ResizeObserver(remedir)
    observador.observe(raiz)
    // O alcance depende da altura da TELA, que o ResizeObserver do rastro não vê: ouvimos a janela também.
    addEventListener('resize', remedir)
    return () => {
      observador.disconnect()
      removeEventListener('resize', remedir)
    }
  }, [])

  return (
    <div ref={raizRef} className="rastro">
      <div className="rastro__conteudo">{children}</div>
      {/* key: quando a geometria muda, o React DESMONTA o Feixe e monta outro. Sem isso, as funções passadas ao
          useTransform continuariam presas à primeira medição (closure velha) e a moto pararia no lugar errado. */}
      {geo && <Feixe key={`${geo.largura}x${geo.altura}`} geo={geo} raiz={raizRef} estatico={!!reduzido} />}
    </div>
  )
}

function Feixe({
  geo,
  raiz,
  estatico,
}: {
  geo: Geometria
  raiz: RefObject<HTMLDivElement | null>
  estatico: boolean
}) {
  const { scrollY } = useScroll()

  // Passo 2 em ação: scroll da página → posição da linha de leitura dentro do rastro → comprimento do caminho.
  const alvo = useTransform(scrollY, (y) => {
    const el = raiz.current
    if (!el) return 0
    const topo = el.getBoundingClientRect().top + y // topo do rastro na página
    return interpolar(y + innerHeight * LEITURA - topo, geo.entrada, geo.saida)
  })

  // Passo 3: a mola. stiffness alto + damping alto = segue o scroll de perto, mas sem trancos da roda do mouse.
  const comprimento = useSpring(alvo, { stiffness: 140, damping: 28, mass: 0.6 })
  // O rastro aceso termina na TRASEIRA da moto (comprimento - MOTO): a luz sai de trás dela, nunca da frente.
  const progresso = useTransform(comprimento, (c) => (estatico ? 1 : Math.min(1, Math.max(0, c - MOTO) / geo.total)))

  // A moto "acelera" visualmente: quanto mais rápido o comprimento muda, mais longo o feixe quente atrás dela.
  const velocidade = useSpring(0, { stiffness: 200, damping: 30 })
  // A cauda é desenhada com o comprimento máximo (CAUDA) e encolhida por escala: parada, 1/4; a toda, inteira.
  const caudaEscala = useTransform(velocidade, [0, 1], [0.25, 1])
  const brilho = useTransform(velocidade, [0, 1], [0.55, 1])

  // A moto tem UM dono: esta função, que escreve o atributo transform do SVG a cada mudança do comprimento.
  // Por que não style={{ x, y, rotate }} do Motion: em SVG, o Motion gira o elemento em volta do CENTRO do desenho
  // (transform-box: fill-box), e o centro do desenho da moto não é o ponto que toca a pista: cada curva a jogava
  // para fora da linha. No atributo transform, tudo gira em volta da origem (0,0), que é exatamente o ponto da pista.
  const motoRef = useRef<SVGGElement>(null)
  const posicionar = (c: number) => {
    const el = motoRef.current
    if (!el) return
    // O centro da moto fica meia moto atrás da ponta (c), e a traseira, uma moto atrás: onde o rastro termina.
    // No fim, c passa do total: a moto para com o centro na ponta do caminho (Math.min).
    const { x, y, angulo } = pontoEm(geo, Math.min(geo.total, Math.max(0, c - MOTO / 2)))
    el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) ${orientacao(angulo, x < geo.largura / 2)}`)
    // Aparece suavemente no começo; no fim, fica estacionada na ponta do caminho (não some mais).
    el.setAttribute('opacity', String(Math.min(1, Math.max(0, c / 40))))
    velocidade.set(Math.min(Math.abs(comprimento.getVelocity()) / 1500, 1))
  }
  useMotionValueEvent(comprimento, 'change', posicionar)
  // Posiciona já no primeiro quadro, antes de qualquer scroll (o evento 'change' só vem quando o valor muda).
  useLayoutEffect(() => posicionar(comprimento.get()))

  return (
    <svg
      className="rastro__svg"
      width={geo.largura}
      height={geo.altura}
      viewBox={`0 0 ${geo.largura} ${geo.altura}`}
      aria-hidden="true"
    >
      <defs>
        {/* As cores vão no style, e não em stopColor="var(--neon)": atributos de apresentação do SVG não leem
            variáveis CSS, e o degradê ficava preto. O degradê da cauda: transparente atrás, branco-quente na moto. */}
        <linearGradient id="rastro-cauda" x1="0" x2="1">
          <stop offset="0" style={{ stopColor: 'var(--neon)', stopOpacity: 0 }} />
          <stop offset="1" style={{ stopColor: 'var(--neon-quente)', stopOpacity: 1 }} />
        </linearGradient>
        {/* O casco: verniz preto. Reflexo cinza no topo, preto no meio, e um leve verde na base (o chão aceso). */}
        <linearGradient id="moto-casco" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a524e" />
          <stop offset="0.16" stopColor="#151817" />
          <stop offset="0.55" stopColor="#050605" />
          <stop offset="0.9" stopColor="#0b120d" />
          <stop offset="1" stopColor="#1d3b25" />
        </linearGradient>
        {/* O cilindro da roda: claro em cima, cinza embaixo, como uma superfície curva iluminada de cima. */}
        <linearGradient id="moto-cilindro" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#c9d3cd" />
          <stop offset="1" stopColor="#6f7a74" />
        </linearGradient>
        {/* O vão da roda: escuro no centro e um pouco mais claro na borda, para dar profundidade. */}
        <radialGradient id="moto-buraco">
          <stop offset="0.55" stopColor="#020302" />
          <stop offset="1" stopColor="#1e2421" />
        </radialGradient>
        {/* Cromo: faixas claras e escuras alternadas, como metal polido refletindo o ambiente. */}
        <linearGradient id="moto-cromo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f7f5" />
          <stop offset="0.35" stopColor="#8d9892" />
          <stop offset="0.5" stopColor="#2b302d" />
          <stop offset="0.7" stopColor="#c7d0cb" />
          <stop offset="1" stopColor="#5b6560" />
        </linearGradient>
        {/* O reflexo especular: some nas pontas e acende no meio. */}
        <linearGradient id="moto-reflexo" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        {/* O brilho do neon: feGaussianBlur borra uma cópia do desenho; feMerge empilha o borrão duas vezes (mais
            forte) e o desenho nítido por cima. É o "glow". Só os detalhes verdes da moto usam: é uma área pequena. */}
        <filter id="moto-neon" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="borrao" />
          <feMerge>
            <feMergeNode in="borrao" />
            <feMergeNode in="borrao" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* O halo da moto: um brilho redondo que some nas bordas. */}
        <radialGradient id="rastro-halo">
          <stop offset="0" style={{ stopColor: 'var(--neon)', stopOpacity: 0.7 }} />
          <stop offset="1" style={{ stopColor: 'var(--neon)', stopOpacity: 0 }} />
        </radialGradient>
      </defs>

      {/* O trilho apagado: o caminho inteiro, quase invisível. Mostra para onde a moto vai. */}
      <path className="rastro__trilho" d={geo.d} />

      {/* O rastro aceso, em três camadas iguais e de larguras diferentes: luz de verdade tem um halo largo e fraco,
          um corpo colorido e um núcleo quase branco. pathLength é a fração do caminho já desenhada (0 → 1). */}
      <motion.path className="rastro__halo" d={geo.d} style={{ pathLength: progresso }} />
      <motion.path className="rastro__corpo" d={geo.d} style={{ pathLength: progresso }} />
      <motion.path className="rastro__nucleo" d={geo.d} style={{ pathLength: progresso }} />

      {/* As curvas: cada uma acende e solta uma onda de choque quando a moto passa por ela. */}
      {geo.curvas.map((c, i) => (
        <Curva key={i} x={c.x} y={c.y} em={c.em} comprimento={comprimento} estatico={estatico} />
      ))}

      {/* A moto de luz, vista de lado. Origem (0,0) = o centro da moto NO CHÃO: a carenagem encosta na linha
          (y = 0) e a moto aponta para +x. Quem a posiciona e gira é a função posicionar(), lá em cima.
          O grupo de dentro amplia o desenho (ESCALA): as coordenadas abaixo estão em unidades de desenho. */}
      {!estatico && (
        <g ref={motoRef} className="rastro__moto">
          <g transform={`scale(${ESCALA})`}>
            {/* O brilho no chão, embaixo da moto: uma elipse achatada sobre a pista. */}
            <ellipse cx="0" cy="0" rx="74" ry="7" fill="url(#rastro-halo)" className="rastro__moto-halo" />

            {/* O feixe quente que sai da traseira. originX: 1 ancora a escala na ponta colada na moto. */}
            <motion.rect
              x={-MOTO_DESENHO / 2 - CAUDA}
              y="-1.6"
              width={CAUDA}
              height="3.2"
              rx="1.6"
              fill="url(#rastro-cauda)"
              style={{ scaleX: caudaEscala, originX: 1, opacity: brilho }}
            />

            {/* A carenagem: uma cápsula só que envolve as duas rodas. O preenchimento é um degradê vertical
                (url(#moto-casco)): topo cinza de reflexo, meio preto, base um pouco mais clara pelo chão aceso.
                É esse degradê que faz o preto parecer verniz em vez de uma cor chapada. */}
            <path className="rastro__moto-casco" d={CASCO_D} />

            {/* O banco: a peça mais escura, encaixada na curva do topo. */}
            <path
              className="rastro__moto-banco"
              d="M -31 -41.5 C -22 -46.5, -6 -45.5, 3 -42.2 C -6 -40.3, -20 -39.6, -31 -41.5 Z"
            />

            {/* Linhas de painel: emendas finas da carenagem. Detalhe pequeno, mas é o que tira a cara de "brinquedo". */}
            <path className="rastro__moto-painel" d="M -12 -11 C -13 -20, -11 -30, -6 -40" />
            <path className="rastro__moto-painel" d="M 22 -46 C 20 -36, 22 -24, 27 -16" />

            {/* As rodas sem cubo. De fora para dentro: o anel verde aceso (com brilho), o cilindro claro da roda
                (degradê, para parecer uma superfície curva) e o centro vazado, escuro no meio (profundidade). */}
            {[-RODA_X, RODA_X].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy={RODA_Y} r={RODA - 4} fill="url(#moto-buraco)" />
                <circle className="rastro__moto-cilindro" cx={cx} cy={RODA_Y} r={RODA - 5.5} />
                <circle className="rastro__moto-aro" cx={cx} cy={RODA_Y} r={RODA - 1.5} filter="url(#moto-neon)" />
                <circle className="rastro__moto-aro-nucleo" cx={cx} cy={RODA_Y} r={RODA - 1.5} />
              </g>
            ))}

            {/* O acento verde na traseira: um pedaço do arco de trás, aceso. */}
            <path
              className="rastro__moto-acento"
              d={`M ${-RODA_X - CASCO + 1.5} ${RODA_Y - 6} A ${CASCO - 1.5} ${CASCO - 1.5} 0 0 1 ${-RODA_X - 8} ${RODA_Y - CASCO + 2}`}
              filter="url(#moto-neon)"
            />

            {/* A faixa verde: desenhada como FORMA (e não como traço) para afinar nas pontas, como na referência. */}
            <path
              className="rastro__moto-faixa"
              d="M -29 -42.5 C -6 -41.5, 10 -33, 15.5 -12.5 L 13.6 -12.5 C 8 -31, -7 -39.5, -29 -40.6 Z"
              filter="url(#moto-neon)"
            />

            {/* O reflexo especular: a luz do ambiente batendo no topo curvo. Degradê horizontal que some nas pontas. */}
            <path
              className="rastro__moto-reflexo"
              d={`M ${-RODA_X - CASCO + 4} ${RODA_Y - 12} Q ${-RODA_X - 6} ${RODA_Y - CASCO + 0.5} ${-RODA_X + 8} ${RODA_Y - CASCO + 0.8}`}
            />
            <path className="rastro__moto-reflexo" d={`M 6 -44 C 12 -47.3, 20 -47.4, ${RODA_X + 6} ${RODA_Y - CASCO + 0.8}`} />

            {/* A cápsula cromada: cromo é um degradê com faixas claras e escuras alternadas (reflete o ambiente). */}
            <rect x={-12} y={-26} width={22} height={11} rx={5.5} fill="url(#moto-cromo)" />
            <rect className="rastro__moto-capsula-borda" x={-12} y={-26} width={22} height={11} rx={5.5} />
            <path className="rastro__moto-capsula-brilho" d="M -8 -23.5 L 6 -23.5" />

            {/* O garfo e o guidão, em cromo. */}
            <path className="rastro__moto-guidao" d={`M ${RODA_X - 7} ${RODA_Y - CASCO + 1} L ${RODA_X - 1} -57 L ${RODA_X + 7} -58.5`} />
            <path className="rastro__moto-guidao rastro__moto-guidao--fino" d={`M ${RODA_X - 3} -50 L ${RODA_X + 4} -44`} />

            {/* O farol, na ponta da frente. */}
            <circle className="rastro__moto-farol" cx={RODA_X + CASCO - 1.2} cy={RODA_Y} r="1.8" filter="url(#moto-neon)" />
          </g>
        </g>
      )}
    </svg>
  )
}

function Curva({
  x,
  y,
  em,
  comprimento,
  estatico,
}: {
  x: number
  y: number
  em: number
  comprimento: MotionValue<number>
  estatico: boolean
}) {
  // Antes da moto chegar: apagada. Ao passar: acende de vez (24 px de caminho) e fica acesa.
  const aceso = useTransform(comprimento, [em - 24, em], [0.2, 1])
  // A onda de choque: nos 220 px seguintes ao ponto, um anel cresce de 0 a 46 e some.
  const raio = useTransform(comprimento, [em, em + 220], [0, 46])
  const onda = useTransform(comprimento, [em - 1, em, em + 220], [0, 0.9, 0])

  if (estatico) return <circle className="rastro__curva" cx={x} cy={y} r="5" />

  return (
    <g>
      <motion.circle className="rastro__onda" cx={x} cy={y} r={raio} style={{ opacity: onda }} />
      <motion.circle className="rastro__curva" cx={x} cy={y} r="5" style={{ opacity: aceso }} />
    </g>
  )
}
