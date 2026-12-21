import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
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
import supra from '../../photos/supra.png'
import { adicionar, remover } from '../lib/scheduler'
import { COLUNAS, LINHAS, criarBandeira } from '../efeitos/bandeira'
import { PX, naGrade } from '../efeitos/pixel'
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
/**
 * Um carro na pista: a imagem recortada (de lado, apontando para a direita) e as medidas tiradas dela.
 * Tudo em px DA IMAGEM; a escala para a tela sai de comprimento / largura.
 */
interface Carro {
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

/** O seu carro. photos/skyline.png, recortado por scripts/recortar-fundo.ps1. */
const SKYLINE: Carro = {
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

/** O rival. photos/supra.png, recortado por scripts/recortar-fundo-conectado.ps1 (fundo branco, flood fill):
 *  -SombraDesdeY 345 -Espelhar, a partir de photos/supra-original.png, e reduzido para 360 px de largura. */
const SUPRA: Carro = {
  nome: 'supra',
  imagem: supra,
  largura: 360,
  altura: 116,
  chao: 113,
  rodas: [
    { x: 80, y: 86 },
    { x: 292, y: 86.5 },
  ],
  giroR: 23,
  pneuR: 26,
  comprimento: 150,
  neon: '#ff7a1a',
}

/** O comprimento do SEU carro na tela: é o que o rastro e o scroll usam. */
const MOTO = SKYLINE.comprimento

/**
 * A disputa: quantos px o rival está à frente (+) ou atrás (-) de você, conforme o progresso do percurso (0 → 1).
 * Ele larga na frente; entre 35% e 65% do percurso você o alcança e ultrapassa (smoothstep = transição suave, sem
 * tranco); daí em diante ele fica para trás.
 */
const VANTAGEM_MAX = 240
function vantagemDoRival(progresso: number) {
  const t = Math.min(1, Math.max(0, (progresso - 0.35) / 0.3))
  const suave = t * t * (3 - 2 * t) // smoothstep: começa e termina devagar
  return VANTAGEM_MAX * (1 - 2 * suave)
}
/** O rival corre numa faixa ao lado (px): deslocado para o lado do "teto" dos carros, ele fica visualmente atrás. */
const FAIXA_RIVAL = 8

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

/** Para onde aponta o "teto" do carro na tela (um vetor unitário), conforme a orientação acima. */
function teto(angulo: number, naEsquerda: boolean) {
  if (Math.abs(angulo) < 1 || Math.abs(Math.abs(angulo) - 180) < 1) return { x: 0, y: -1 }
  return naEsquerda ? { x: 1, y: 0 } : { x: -1, y: 0 }
}

/** A largura da pista, em px, de zebra a zebra. O asfalto é um pouco mais estreito (as zebras aparecem nas bordas). */
const LARGURA_PISTA = 40
const LARGURA_ASFALTO = 24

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
  // rastro. Tudo o que o caminho precisa fazer tem de caber antes disso, senão a moto nunca chega.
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

/**
 * O caminho do RIVAL: o mesmo zigue-zague, deslocado `faixa` px para o lado do teto (a faixa dele).
 * Cada segmento tem o seu deslocamento (teto()). Como o caminho só tem retas horizontais e verticais, num canto basta
 * SOMAR os deslocamentos das duas retas que se encontram ali: uma move o x, a outra move o y.
 */
function caminhoParalelo(geo: Geometria, faixa: number) {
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
  // A pista só muda quando a geometria muda: pintada uma vez (useMemo), não a cada quadro.
  const pista = useMemo(() => desenharPista(geo), [geo])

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
  // O rastro do rival: o mesmo cálculo, com a vantagem dele, num caminho paralelo (a faixa dele).
  const caminhoRival = useMemo(() => caminhoParalelo(geo, FAIXA_RIVAL), [geo])
  const progressoRival = useTransform(comprimento, (c) =>
    estatico ? 1 : Math.min(1, Math.max(0, c - MOTO + vantagemDoRival(c / geo.total)) / geo.total),
  )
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
  const carroRef = useRef<SVGGElement>(null)
  const rodasRef = useRef<(SVGGElement | null)[]>([])
  const rivalRef = useRef<SVGGElement>(null)
  const rodasRivalRef = useRef<(SVGGElement | null)[]>([])

  /**
   * Põe um carro na pista: o centro dele na distância `centro` do caminho, deslocado `faixa` px para o lado do teto.
   * As rodas rolam sem deslizar: andar uma circunferência (2πr) = uma volta. Então o ângulo, em radianos, é a
   * distância percorrida dividida pelo raio do pneu NA TELA. Rolar para cima gira ao contrário.
   */
  const colocar = (
    el: SVGGElement | null,
    rodas: (SVGGElement | null)[],
    carro: Carro,
    centro: number,
    faixa: number,
  ) => {
    if (!el) return
    const escala = carro.comprimento / carro.largura
    const { x, y, angulo } = pontoEm(geo, Math.min(geo.total, Math.max(0, centro)))
    const naEsquerda = x < geo.largura / 2
    const t = teto(angulo, naEsquerda)
    el.setAttribute(
      'transform',
      `translate(${(x + t.x * faixa).toFixed(2)} ${(y + t.y * faixa).toFixed(2)}) ${orientacao(angulo, naEsquerda)}`,
    )
    const graus = ((centro / (carro.pneuR * escala)) * 180) / Math.PI
    carro.rodas.forEach((roda, i) => {
      // O centro de giro em coordenadas locais: a imagem está deslocada por (-largura/2, -chao).
      rodas[i]?.setAttribute(
        'transform',
        `rotate(${graus.toFixed(2)} ${roda.x - carro.largura / 2} ${roda.y - carro.chao})`,
      )
    })
  }

  const posicionar = (c: number) => {
    // O SEU carro: o centro fica meia moto atrás da ponta (c), e a traseira, uma moto atrás: onde o rastro termina.
    // No fim, c passa do total: o carro para com o centro na ponta do caminho (o Math.min dentro de colocar).
    colocar(carroRef.current, rodasRef.current, SKYLINE, c - MOTO / 2, 0)
    // Aparece suavemente no começo; no fim, fica estacionado na ponta do caminho.
    const opacidade = String(Math.min(1, Math.max(0, c / 40)))
    carroRef.current?.setAttribute('opacity', opacidade)
    velocidade.set(Math.min(Math.abs(comprimento.getVelocity()) / 1500, 1))

    // O RIVAL: a mesma conta, com a vantagem dele somada, na faixa ao lado.
    const rival = c - MOTO / 2 + vantagemDoRival(c / geo.total)
    colocar(rivalRef.current, rodasRivalRef.current, SUPRA, rival, FAIXA_RIVAL)
    rivalRef.current?.setAttribute('opacity', opacidade)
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
        {/* As cores vão no style, e não em stopColor="var(--marca)": atributos de apresentação do SVG não leem
            variáveis CSS, e o degradê ficava preto. O degradê da cauda: transparente atrás, branco-quente na moto. */}
        {[SKYLINE, SUPRA].map((carro) => (
          <linearGradient key={carro.nome} id={`${carro.nome}-cauda`} x1="0" x2="1">
            <stop offset="0" stopColor={carro.neon} stopOpacity="0" />
            <stop offset="1" style={{ stopColor: `color-mix(in srgb, ${carro.neon} 25%, white)` }} />
          </linearGradient>
        ))}
        {/* Os recortes redondos das rodas de cada carro, nas coordenadas locais dele (a imagem começa em
            -largura/2, -chao). O id leva o nome do carro para os recortes de um não servirem no outro. */}
        {[SKYLINE, SUPRA].map((carro) =>
          carro.rodas.map((roda, i) => (
            <clipPath key={`${carro.nome}-${i}`} id={`${carro.nome}-roda-${i}`}>
              <circle cx={roda.x - carro.largura / 2} cy={roda.y - carro.chao} r={carro.giroR} />
            </clipPath>
          )),
        )}
        {/* A luz do neon no chão, um degradê por carro (cada um tem a sua cor): forte no centro, sumindo nas bordas. */}
        {[SKYLINE, SUPRA].map((carro) => (
          <radialGradient key={carro.nome} id={`${carro.nome}-neon-chao`}>
            <stop offset="0" stopColor={carro.neon} stopOpacity="0.85" />
            <stop offset="0.6" stopColor={carro.neon} stopOpacity="0.35" />
            <stop offset="1" stopColor={carro.neon} stopOpacity="0" />
          </radialGradient>
        ))}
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

      {/* A PISTA, em pixel art: uma imagem de baixa resolução (1 pixel dela = PX px na tela), pintada pixel a pixel
          por desenharPista() e ampliada sem suavizar (image-rendering: pixelated, no CSS). */}
      <image className="pista" href={pista.url} x={0} y={0} width={pista.largura * PX} height={pista.altura * PX} />

      {/* A bandeira de chegada, fincada na beirada da pista EM CIMA da linha quadriculada de chegada (que
          desenharPista() pinta nos últimos CHEGADA px do caminho). Ela tremula no sentido em que o carro chega. */}
      {(() => {
        const ultimo = geo.segmentos[geo.segmentos.length - 1]
        const sentido = ultimo.x2 >= ultimo.x1 ? 1 : -1
        return (
          <BandeiraDeChegada
            x={naGrade(ultimo.x2 - sentido * (CHEGADA / 2))}
            y={naGrade(ultimo.y2 - LARGURA_PISTA / 2) - PX / 2}
            sentido={sentido}
            comprimento={comprimento}
            total={geo.total}
            estatico={estatico}
          />
        )
      })()}

      {/* O rastro do LED: uma luz azul fina no meio da pista, desenhada só até onde o carro já passou. */}
      {/* O brilho é um segundo traço, largo e transparente, por baixo: mais leve que um filtro de blur, que seria
          recalculado a cada quadro sobre um caminho do tamanho da página inteira. */}
      <motion.path
        className="pista__rastro pista__rastro--brilho pista__rastro--rival"
        d={caminhoRival}
        style={{ pathLength: progressoRival }}
      />
      <motion.path className="pista__rastro pista__rastro--rival" d={caminhoRival} style={{ pathLength: progressoRival }} />
      <motion.path className="pista__rastro pista__rastro--brilho" d={geo.d} style={{ pathLength: progresso }} />
      <motion.path className="pista__rastro" d={geo.d} style={{ pathLength: progresso }} />

      {/* Os carros. Origem (0,0) de cada um = o centro do carro NO CHÃO, apontando para +x: é o ponto que colocar()
          põe sobre a pista. O rival vem ANTES no SVG: fica por baixo, como se estivesse na faixa de trás. */}
      {!estatico && (
        <g ref={rivalRef} className="rastro__moto">
          <Cauda carro={SUPRA} escala={caudaEscala} brilho={brilho} />
          <ImagemDoCarro carro={SUPRA} rodasRef={rodasRivalRef} />
        </g>
      )}
      {!estatico && (
        <g ref={carroRef} className="rastro__moto">
          <Cauda carro={SKYLINE} escala={caudaEscala} brilho={brilho} />
          <ImagemDoCarro carro={SKYLINE} rodasRef={rodasRef} />
        </g>
      )}
    </svg>
  )
}

/** O feixe quente que sai da traseira de um carro, na cor do neon dele. Encolhe parado e estica em velocidade
 *  (escala); originX: 1 ancora a escala na ponta colada no carro. */
function Cauda({ carro, escala, brilho }: { carro: Carro; escala: MotionValue<number>; brilho: MotionValue<number> }) {
  const e = carro.comprimento / carro.largura
  const L = carro.largura
  return (
    <g transform={`scale(${e})`}>
      <motion.rect
        x={-L / 2 - CAUDA / e}
        y={-1.6 / e}
        width={CAUDA / e}
        height={3.2 / e}
        rx={1.6 / e}
        fill={`url(#${carro.nome}-cauda)`}
        style={{ scaleX: escala, originX: 1, opacity: brilho }}
      />
    </g>
  )
}

/**
 * A imagem de um carro, com as rodas girando. Ampliada (escala) e deslocada para que o meio dela e a linha dos pneus
 * caiam na origem.
 *
 * As rodas girando: a MESMA imagem, desenhada de novo por cima, mas recortada num círculo do tamanho do aro
 * (clipPath) e girada em volta do centro dele. Como a roda é redonda, girar o recorte = girar a roda. O clipPath fica
 * no grupo de fora (parado) e o giro no de dentro: assim o círculo do recorte não gira junto, só o que aparece através
 * dele. Quem escreve o giro é colocar(), pelos refs.
 */
function ImagemDoCarro({ carro, rodasRef }: { carro: Carro; rodasRef: RefObject<(SVGGElement | null)[]> }) {
  const imagem = (
    <image href={carro.imagem} x={-carro.largura / 2} y={-carro.chao} width={carro.largura} height={carro.altura} />
  )
  const e = carro.comprimento / carro.largura
  const L = carro.largura
  return (
    <g transform={`scale(${e})`}>
      {/* O neon embaixo do carro, na cor dele: a luz refletida no chão (elipse com degradê radial) e a fita de LED
          em si, uma linha fina e forte entre as rodas, com brilho. Vem ANTES da imagem, para ficar por baixo.
          A fita é a cor do neon misturada com branco (color-mix): LED aceso é mais claro no centro.
          A "respiração" é a animação CSS do grupo. */}
      <g className="rastro__carro-neon">
        <ellipse cx="0" cy={-6 / e} rx={L * 0.52} ry={14 / e} fill={`url(#${carro.nome}-neon-chao)`} />
        <rect
          x={-L * 0.3}
          y={-9 / e}
          width={L * 0.6}
          height={2 / e}
          rx={1 / e}
          style={{ fill: `color-mix(in srgb, ${carro.neon} 55%, white)` }}
          filter="url(#carro-neon-brilho)"
        />
      </g>
      {imagem}
      {carro.rodas.map((_, i) => (
        <g key={i} clipPath={`url(#${carro.nome}-roda-${i})`}>
          <g ref={(el) => void (rodasRef.current[i] = el)}>{imagem}</g>
        </g>
      ))}
    </g>
  )
}

/** A altura do mastro da bandeira, em pixels da pixel art. */
const MASTRO = 24

/**
 * A bandeira quadriculada de chegada, em pixel art: um mastro fincado na beirada da pista e o pano no alto dele.
 * O pano é uma ilha rAF (src/efeitos/bandeira.ts, ADR 0001): este componente só cria as colunas de pixels, liga o
 * efeito no scheduler enquanto a bandeira está na tela e entrega a ele um número, o quanto o carro já chegou.
 */
function BandeiraDeChegada({
  x,
  y,
  sentido,
  comprimento,
  total,
  estatico,
}: {
  x: number
  y: number
  sentido: number
  comprimento: MotionValue<number>
  total: number
  estatico: boolean
}) {
  const panoRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const pano = panoRef.current
    if (!pano || estatico) return
    const colunas = [...pano.children] as SVGGElement[]
    // A chegada: 0 até faltarem 400 px para o fim, 1 quando o carro cruza a linha. Só um número atravessa a fronteira.
    const modulo = criarBandeira(colunas, () => Math.min(1, Math.max(0, 1 - (total - comprimento.get()) / 400)))

    // Só roda enquanto a bandeira está na tela: fora dela, o scheduler nem a chama.
    const observador = new IntersectionObserver(([e]) => (e.isIntersecting ? adicionar(modulo) : remover(modulo)))
    observador.observe(pano)
    return () => {
      observador.disconnect()
      remover(modulo)
    }
  }, [comprimento, total, estatico])

  // As colunas do pano: cada uma é um <g> com LINHAS pixels (rects de 1×1, em unidades de pixel da pixel art).
  // O xadrez é em quadrados de 2×2 pixels. O efeito move e sombreia a coluna inteira.
  const colunas = []
  for (let i = 0; i < COLUNAS; i++) {
    const pixels = []
    for (let j = 0; j < LINHAS; j++) {
      const branco = (Math.floor(i / 2) + Math.floor(j / 2)) % 2 === 0
      pixels.push(<rect key={j} x={i} y={j} width={1} height={1} fill={branco ? '#f2f2f2' : '#16181c'} />)
    }
    colunas.push(<g key={i}>{pixels}</g>)
  }

  // O mastro está em px de tela. O pano está em pixels da pixel art (1 = um pixel) e o scale(PX) o amplia para a tela;
  // por isso o efeito desloca as colunas em pixels inteiros do pano. scale(sentido): se o carro chega da direita para
  // a esquerda, a bandeira é espelhada e tremula para a esquerda.
  return (
    <g className="bandeira" transform={`translate(${x} ${y}) scale(${sentido} 1)`}>
      {/* O mastro: uma haste de 1 pixel de largura, com uma bolinha (2×2) no topo. */}
      <rect className="bandeira__mastro" x={-PX / 2} y={-MASTRO * PX} width={PX} height={MASTRO * PX} />
      <rect className="bandeira__ponta" x={-PX} y={-(MASTRO + 2) * PX} width={PX * 2} height={PX * 2} />
      {/* O pano, preso no mastro pela borda esquerda, a partir do topo. */}
      <g transform={`translate(${PX / 2} ${-MASTRO * PX}) scale(${PX})`}>
        <g ref={panoRef} className="bandeira__pano">
          {colunas}
        </g>
      </g>
    </g>
  )
}

/** A linha quadriculada de chegada: os últimos CHEGADA px do caminho. A largada: os primeiros LARGADA px. */
const CHEGADA = 8
const LARGADA = 8

/**
 * Pinta a pista em pixel art: um canvas de baixa resolução (1 pixel = PX px na tela), pixel a pixel.
 * Para cada pixel, duas medidas em relação ao caminho decidem a cor:
 *   - a DISTÂNCIA até o caminho: perto = asfalto; um pouco mais longe = zebra; na beirada = contorno escuro;
 *     longe = vazio. Nos cantos, a distância forma um arco: as curvas saem arredondadas sozinhas;
 *   - a POSIÇÃO AO LONGO do caminho (s): alterna os blocos vermelhos e brancos da zebra, o tracejado da faixa central
 *     e marca a largada e a chegada quadriculadas.
 * Devolve a imagem como data URL (um PNG dentro de uma string), para o <image> do SVG.
 */
function desenharPista(geo: Geometria) {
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
    const ix = k % L
    const iy = Math.floor(k / L)
    const xadrez = (ix + iy) % 2 === 0 ? 0xf2f2f2 : 0x16181c

    if (d > meiaPista) pintar(k, 0x0b0c0f) // o contorno escuro de 1 pixel em volta da pista
    else if (s < LARGADA || s > geo.total - CHEGADA) pintar(k, xadrez) // largada e chegada
    else if (d > meioAsfalto) pintar(k, Math.floor(s / 8) % 2 ? 0xd62828 : 0xeeeeee) // zebra, blocos de 8 px
    else if (d < PX / 2 && Math.floor(s / 16) % 2 === 0) pintar(k, 0xc8c8c8) // faixa central tracejada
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
