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
import skyline from '../../photos/skyline.png'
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
/** A imagem do carro (photos/skyline.png, recortada por scripts/recortar-fundo.ps1): tamanho em px da imagem. */
const IMG_L = 360
const IMG_A = 111
/** A linha, na imagem, onde os pneus tocam o chão: é ela que fica sobre a pista. */
const IMG_CHAO = 104
/** O comprimento do carro na tela, em px. A escala sai daí: a imagem tem 360 px e é reduzida até esse tamanho. */
const MOTO = 150
const ESCALA = MOTO / IMG_L

/**
 * As rodas, medidas na imagem (centro dos aros prateados, que são simétricos: o centro deles é o eixo).
 * GIRO_R é o recorte que gira: o aro + um pouco do pneu, sem chegar no para-lama (senão ele giraria junto).
 * PNEU_R é o raio do pneu inteiro: é ele que rola no chão e define a velocidade de giro.
 */
const RODAS_IMG = [
  { x: 77.5, y: 80.5 },
  { x: 292, y: 80.5 },
]
const GIRO_R = 23
const PNEU_R = 26.5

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
  const rodasRef = useRef<(SVGGElement | null)[]>([])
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

    // As rodas rolam sem deslizar: andar uma circunferência (2πr) = uma volta. Então o ângulo, em radianos, é a
    // distância percorrida dividida pelo raio do pneu NA TELA (PNEU_R × ESCALA). Rolar para cima gira ao contrário.
    const graus = ((c / (PNEU_R * ESCALA)) * 180) / Math.PI
    RODAS_IMG.forEach((roda, i) => {
      // O centro de giro em coordenadas locais: a imagem está deslocada por (-IMG_L/2, -IMG_CHAO).
      rodasRef.current[i]?.setAttribute(
        'transform',
        `rotate(${graus.toFixed(2)} ${roda.x - IMG_L / 2} ${roda.y - IMG_CHAO})`,
      )
    })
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
        {/* Os recortes redondos das rodas, nas coordenadas locais do carro (a imagem começa em -IMG_L/2, -IMG_CHAO). */}
        {RODAS_IMG.map((roda, i) => (
          <clipPath key={i} id={`carro-roda-${i}`}>
            <circle cx={roda.x - IMG_L / 2} cy={roda.y - IMG_CHAO} r={GIRO_R} />
          </clipPath>
        ))}
        {/* A luz do neon no chão: azul forte no centro, sumindo nas bordas. */}
        <radialGradient id="carro-neon-chao">
          <stop offset="0" stopColor="#2d8cff" stopOpacity="0.85" />
          <stop offset="0.6" stopColor="#2d8cff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#2d8cff" stopOpacity="0" />
        </radialGradient>
        {/* O brilho da fita de LED: o mesmo truque do glow (cópia borrada por baixo + a fita nítida por cima). */}
        <filter id="carro-neon-brilho" x="-20%" y="-400%" width="140%" height="900%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="borrao" />
          <feMerge>
            <feMergeNode in="borrao" />
            <feMergeNode in="borrao" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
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

      {/* O carro em pixel art. Origem (0,0) = o centro do carro NO CHÃO, apontando para +x: é o ponto que a função
          posicionar() coloca sobre a pista. Dentro, o sprite é ampliado (ESCALA) e deslocado para que o meio dele e a
          linha dos pneus caiam na origem. */}
      {!estatico && (
        <g ref={motoRef} className="rastro__moto">
          <g transform={`scale(${ESCALA})`}>
            {/* O feixe quente que sai da traseira. originX: 1 ancora a escala na ponta colada no carro. */}
            <motion.rect
              x={-IMG_L / 2 - CAUDA / ESCALA}
              y={-1.6 / ESCALA}
              width={CAUDA / ESCALA}
              height={3.2 / ESCALA}
              rx={1.6 / ESCALA}
              fill="url(#rastro-cauda)"
              style={{ scaleX: caudaEscala, originX: 1, opacity: brilho }}
            />

            {/* O neon embaixo do carro: a luz azul refletida no chão (uma elipse com degradê radial, forte no meio e
                sumindo nas bordas) e a fita de LED em si, uma linha fina e forte entre as rodas, com brilho borrado.
                Vem ANTES do carro no SVG, para ficar por baixo dele. A "respiração" é a animação CSS do grupo. */}
            <g className="rastro__carro-neon">
              <ellipse cx="0" cy={-6 / ESCALA} rx={IMG_L * 0.52} ry={14 / ESCALA} fill="url(#carro-neon-chao)" />
              <rect
                x={-IMG_L * 0.3}
                y={-9 / ESCALA}
                width={IMG_L * 0.6}
                height={2 / ESCALA}
                rx={1 / ESCALA}
                fill="#7fbcff"
                filter="url(#carro-neon-brilho)"
              />
            </g>

            {/* O carro: a imagem recortada, deslocada para que o meio dela e a linha dos pneus caiam na origem. */}
            <image href={skyline} x={-IMG_L / 2} y={-IMG_CHAO} width={IMG_L} height={IMG_A} />

            {/* As rodas girando: a MESMA imagem, desenhada de novo por cima, mas recortada num círculo do tamanho do
                aro (clipPath) e girada em volta do centro dele. Como a roda é redonda, girar o recorte = girar a roda.
                O clipPath fica no grupo de fora (parado) e o giro no de dentro: assim o círculo do recorte não gira
                junto, só o que aparece através dele. */}
            {RODAS_IMG.map((_, i) => (
              <g key={i} clipPath={`url(#carro-roda-${i})`}>
                <g ref={(el) => void (rodasRef.current[i] = el)}>
                  <image href={skyline} x={-IMG_L / 2} y={-IMG_CHAO} width={IMG_L} height={IMG_A} />
                </g>
              </g>
            ))}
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
