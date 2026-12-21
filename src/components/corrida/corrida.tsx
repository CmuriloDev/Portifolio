import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { PX, naGrade } from '../../efeitos/pixel'
import { FAIXA_RIVAL, COMPRIMENTO_CARRO, SKYLINE, SUPRA, orientacao, teto, vantagemDoRival, type Carro } from './carros'
import { LARGURA_PISTA, LEITURA, caminhoParalelo, interpolar, medir, pontoEm, type Geometria } from './geometria'
import { CHEGADA, desenharPista } from './pista-pixel'
import { Cauda, ImagemDoCarro } from './carro'
import { BandeiraDeChegada } from './bandeira-de-chegada'
import { Painel, type PontosDoMapa } from './painel'
import './corrida.css'

/**
 * Corrida: uma pista atravessa a página inteira, em zigue-zague, e dois carros a percorrem enquanto o visitante rola.
 * Este arquivo só COMPÕE as peças; cada uma mora no seu módulo:
 *   - carros.ts: os dados dos carros, a disputa entre eles e como ficam virados na pista;
 *   - geometria.ts: medir a página, montar o caminho e mapear o scroll para o comprimento dele;
 *   - pista-pixel.ts: pintar a pista em pixel art;
 *   - carro.tsx e bandeira-de-chegada.tsx: os desenhos.
 *
 * Como funciona, em quatro passos:
 *
 * 1. MEDIR (geometria.ts). A Corrida envolve os Capítulos (children). Medimos onde cada um começa e montamos um caminho
 *    só com curvas de 90°: desce pela margem esquerda, na emenda entre dois Capítulos vira e cruza a tela, desce pela
 *    margem direita... As curvas ficam nas emendas para a pista nunca passar por cima de texto.
 *
 * 2. MAPEAR O SCROLL (geometria.ts). A "linha de leitura" é um ponto a 60% da altura da tela, e a frente do carro
 *    fica sempre perto dela. Um trecho horizontal não tem altura, então cada curva ganha uma "janela" de scroll
 *    (JANELA px) para o carro cruzar a tela. O resultado é uma tabela scroll → comprimento do caminho.
 *
 * 3. ANIMAR. Esse comprimento vira um MotionValue suavizado por mola (useSpring). Dele saem o pathLength dos rastros
 *    de LED, a posição dos dois carros (o rival com a vantagem dele, numa faixa ao lado) e o giro das rodas.
 *
 * 4. RESPEITAR. Quem pede movimento reduzido vê a pista e os rastros inteiros, parados, sem os carros.
 *
 * ADR 0001: carros e rastros são do Motion (o scroll é a fonte). A única ilha rAF é o pano da bandeira, que é dono só
 * das colunas dele.
 */

export default function Corrida({ children }: { children: ReactNode }) {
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
    <div ref={raizRef} className="corrida">
      <div className="corrida__conteudo">{children}</div>
      {/* key: quando a geometria muda, o React DESMONTA o Percurso e monta outro. Sem isso, as funções passadas ao
          useTransform continuariam presas à primeira medição (closure velha) e o carro pararia no lugar errado. */}
      {geo && <Percurso key={`${geo.largura}x${geo.altura}`} geo={geo} raiz={raizRef} estatico={!!reduzido} />}
    </div>
  )
}

function Percurso({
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
  const comprimento = useSpring(alvo, {
    stiffness: 140,
    damping: 28,
    mass: 0.6,
  })
  // O rastro aceso termina na TRASEIRA do carro (comprimento - COMPRIMENTO_CARRO): a luz sai de trás dele, nunca da frente.
  // O rastro do rival: o mesmo cálculo, com a vantagem dele, num caminho paralelo (a faixa dele).
  const caminhoRival = useMemo(() => caminhoParalelo(geo, FAIXA_RIVAL), [geo])
  const progressoRival = useTransform(comprimento, (c) =>
    estatico ? 1 : Math.min(1, Math.max(0, c - COMPRIMENTO_CARRO + vantagemDoRival(c / geo.total)) / geo.total),
  )
  const progresso = useTransform(comprimento, (c) =>
    estatico ? 1 : Math.min(1, Math.max(0, c - COMPRIMENTO_CARRO) / geo.total),
  )

  // O carro "acelera" visualmente: quanto mais rápido o comprimento muda, mais longa a cauda quente atrás dele.
  const velocidade = useSpring(0, { stiffness: 200, damping: 30 })
  // A cauda é desenhada com o comprimento máximo (CAUDA) e encolhida por escala: parada, 1/4; a toda, inteira.
  const caudaEscala = useTransform(velocidade, [0, 1], [0.25, 1])
  const brilho = useTransform(velocidade, [0, 1], [0.55, 1])

  // O carro tem UM dono: esta função, que escreve o atributo transform do SVG a cada mudança do comprimento.
  // Por que não style={{ x, y, rotate }} do Motion: em SVG, o Motion gira o elemento em volta do CENTRO do desenho
  // (transform-box: fill-box), e o centro do desenho do carro não é o ponto que toca a pista: cada curva a jogava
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

  // Os pontos do mini-mapa do Painel. Quem os move é o posicionar(), junto com os carros: os dois saem do mesmo
  // número, então o ponto nunca se desencontra do carro.
  const pontosRef = useRef<PontosDoMapa>({ skyline: null, supra: null })
  const marcar = (ponto: SVGLineElement | null, centro: number) => {
    if (!ponto) return
    const { x, y } = pontoEm(geo, Math.min(geo.total, Math.max(0, centro)))
    // Uma linha de comprimento zero (início = fim) com ponta quadrada: vira um quadrado de pixel.
    ponto.setAttribute('x1', String(x))
    ponto.setAttribute('x2', String(x))
    ponto.setAttribute('y1', String(y))
    ponto.setAttribute('y2', String(y))
  }

  const posicionar = (c: number) => {
    // O Skyline: o centro fica meio carro atrás da ponta (c), e a traseira, um carro atrás: onde o rastro termina.
    // No fim, c passa do total: o carro para com o centro na ponta do caminho (o Math.min dentro de colocar).
    colocar(carroRef.current, rodasRef.current, SKYLINE, c - COMPRIMENTO_CARRO / 2, 0)
    // Aparece suavemente no começo; no fim, fica estacionado na ponta do caminho.
    const opacidade = String(Math.min(1, Math.max(0, c / 40)))
    carroRef.current?.setAttribute('opacity', opacidade)
    velocidade.set(Math.min(Math.abs(comprimento.getVelocity()) / 1500, 1))

    // O RIVAL: a mesma conta, com a vantagem dele somada, na faixa ao lado.
    const rival = c - COMPRIMENTO_CARRO / 2 + vantagemDoRival(c / geo.total)
    colocar(rivalRef.current, rodasRivalRef.current, SUPRA, rival, FAIXA_RIVAL)
    rivalRef.current?.setAttribute('opacity', opacidade)

    marcar(pontosRef.current.skyline, c - COMPRIMENTO_CARRO / 2)
    marcar(pontosRef.current.supra, rival)
  }
  useMotionValueEvent(comprimento, 'change', posicionar)
  // Posiciona já no primeiro quadro, antes de qualquer scroll (o evento 'change' só vem quando o valor muda).
  useLayoutEffect(() => posicionar(comprimento.get()))

  return (
    <>
      {!estatico && <Painel geo={geo} raiz={raiz} velocidade={velocidade} pontosRef={pontosRef} />}
      <svg
        className="corrida__svg"
        width={geo.largura}
        height={geo.altura}
        viewBox={`0 0 ${geo.largura} ${geo.altura}`}
        aria-hidden="true"
      >
        <defs>
          {/* As cores vão no style, e não em stopColor="var(--marca)": atributos de apresentação do SVG não leem
            variáveis CSS, e o degradê ficava preto. O degradê da cauda: transparente atrás, branco-quente no carro. */}
          {[SKYLINE, SUPRA].map((carro) => (
            <linearGradient key={carro.nome} id={`${carro.nome}-cauda`} x1="0" x2="1">
              <stop offset="0" stopColor={carro.neon} stopOpacity="0" />
              <stop
                offset="1"
                style={{
                  stopColor: `color-mix(in srgb, ${carro.neon} 25%, white)`,
                }}
              />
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
        <motion.path
          className="pista__rastro pista__rastro--rival"
          d={caminhoRival}
          style={{ pathLength: progressoRival }}
        />
        <motion.path className="pista__rastro pista__rastro--brilho" d={geo.d} style={{ pathLength: progresso }} />
        <motion.path className="pista__rastro" d={geo.d} style={{ pathLength: progresso }} />

        {/* Os carros. Origem (0,0) de cada um = o centro do carro NO CHÃO, apontando para +x: é o ponto que colocar()
          põe sobre a pista. O rival vem ANTES no SVG: fica por baixo, como se estivesse na faixa de trás. */}
        {!estatico && (
          <g ref={rivalRef} className="corrida__carro">
            <Cauda carro={SUPRA} escala={caudaEscala} brilho={brilho} />
            <ImagemDoCarro carro={SUPRA} rodasRef={rodasRivalRef} />
          </g>
        )}
        {!estatico && (
          <g ref={carroRef} className="corrida__carro">
            <Cauda carro={SKYLINE} escala={caudaEscala} brilho={brilho} />
            <ImagemDoCarro carro={SKYLINE} rodasRef={rodasRef} />
          </g>
        )}
      </svg>
    </>
  )
}
