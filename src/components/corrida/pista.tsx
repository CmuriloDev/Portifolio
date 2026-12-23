import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { motion, useMotionValueEvent, useSpring, useTransform, type MotionValue } from 'motion/react'
import { FAIXA_RIVAL, COMPRIMENTO_CARRO, SKYLINE, SUPRA, orientacao, teto, vantagemDoRival, type Carro } from './carros'
import { LARGURA_PISTA, caminhoParalelo, pontoEm, type Geometria } from './geometria'
import { Cauda, ImagemDoCarro } from './carro'

/**
 * A Pista: o desenho de UM trecho do percurso, com a pista, os rastros de LED e os dois carros. Vai dentro de
 * um <svg>, nas coordenadas da geometria.
 *
 * Ela não sabe de scroll. Recebe só duas coisas: a geometria do caminho e `comprimento`, o quanto já foi percorrido
 * (a frente do Skyline). Quem converte scroll em comprimento é o trecho que a usa: a Curva (pela faixa horizontal) e a
 * Corrida (pela linha de leitura). É isso que deixa o mesmo desenho servir aos dois trechos.
 *
 * O rastro aceso termina na TRASEIRA do carro (comprimento - COMPRIMENTO_CARRO): a luz sai de trás dele.
 *
 * Os ids do <defs> (degradês, recortes das rodas) se repetem nos dois trechos. Como as definições são idênticas, o
 * url(#id) que pega a primeira da página desenha igual nos dois.
 */
/** A espessura de cada meio-fio, em px. */
const MEIO_FIO = 3
/** A calçada de cada lado, por fora do meio-fio (px): piso escuro, dividido em placas por juntas, com uma guia clara
 *  de 1 px na borda de fora. */
const CALCADA = 12

/** O comprimento das linhas quadriculadas de largada e chegada, em px do caminho. */
export const XADREZ = 16

export function Pista({
  geo,
  comprimento,
  estatico,
  noSite,
  largada = false,
  chegada = false,
  ate = Infinity,
  children,
}: {
  geo: Geometria
  comprimento: MotionValue<number>
  estatico: boolean
  /** Converte o comprimento DESTE trecho no progresso do SITE INTEIRO (0 a 1). A disputa entre os carros usa o
   *  progresso do site: assim o rival não "pula" de posição na emenda entre dois trechos. */
  noSite: (c: number) => number
  /** Pintar a largada quadriculada no começo / a chegada no fim deste trecho. */
  largada?: boolean
  chegada?: boolean
  /** Os carros somem quando o comprimento chega aqui: é onde o trecho seguinte os assume. */
  ate?: number
  /** Desenhado por cima da pista e por baixo dos carros (a bandeira de chegada). */
  children?: ReactNode
}) {
  // O caminho da pista DESENHADA: o mesmo do percurso, mas começando em geo.emprestado. O trecho emprestado (acima) é
  // desenhado pelo trecho de cima; aqui ele seria uma pista dupla. Recalculado só quando a geometria muda (useMemo).
  const dPista = useMemo(() => {
    let d = ''
    for (const s of geo.segmentos) {
      if (s.inicio + s.comprimento <= geo.emprestado) continue // inteiro dentro do trecho emprestado: pula
      if (!d) {
        const p = pontoEm(geo, Math.max(geo.emprestado, s.inicio))
        d = `M${p.x} ${p.y}`
      }
      d += ` L${s.x2} ${s.y2}`
    }
    return d
  }, [geo])

  // As linhas quadriculadas de largada e chegada: um pedacinho do caminho (XADREZ px) pintado com o padrão xadrez.
  const trecho = (de: number, ate: number) => {
    const a = pontoEm(geo, de)
    const b = pontoEm(geo, ate)
    return `M${a.x} ${a.y} L${b.x} ${b.y}`
  }

  // A troca de trecho. Antes de geo.troca, quem mostra os carros é o trecho de cima; depois de `ate`, o de baixo. Sem
  // fade: na troca, os dois trechos põem o carro no mesmo lugar e na mesma direção (veja medir), então ela não aparece.
  const entrada = geo.emprestado > 0 ? geo.troca : -Infinity
  const rastrosVisiveis = useTransform(comprimento, (c) => (estatico || c >= entrada ? 1 : 0))

  // O rastro aceso termina na TRASEIRA do carro (comprimento - COMPRIMENTO_CARRO): a luz sai de trás dele, nunca da frente.
  // O rastro do rival: o mesmo cálculo, com a vantagem dele, num caminho paralelo (a faixa dele).
  const caminhoRival = useMemo(() => caminhoParalelo(geo, FAIXA_RIVAL), [geo])
  const progressoRival = useTransform(comprimento, (c) =>
    estatico ? 1 : Math.min(1, Math.max(0, c - COMPRIMENTO_CARRO + vantagemDoRival(noSite(c))) / geo.total),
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

  const posicionar = (c: number) => {
    const vantagem = vantagemDoRival(noSite(c))
    // O Skyline: o centro fica meio carro atrás da ponta (c), e a traseira, um carro atrás: onde o rastro termina.
    // No fim, c passa do total: o carro para com o centro na ponta do caminho (o Math.min dentro de colocar).
    colocar(carroRef.current, rodasRef.current, SKYLINE, c - COMPRIMENTO_CARRO / 2, 0)
    // Num trecho sem nada antes (a Curva), aparece suavemente na largada; nos outros, só existe entre entrada e ate.
    const opacidade = c < entrada || c >= ate ? '0' : String(geo.emprestado > 0 ? 1 : Math.min(1, Math.max(0, c / 40)))
    carroRef.current?.setAttribute('opacity', opacidade)
    velocidade.set(Math.min(Math.abs(comprimento.getVelocity()) / 1500, 1))

    // O RIVAL: a mesma conta, com a vantagem dele somada, na faixa ao lado.
    const rival = c - COMPRIMENTO_CARRO / 2 + vantagem
    colocar(rivalRef.current, rodasRivalRef.current, SUPRA, rival, FAIXA_RIVAL)
    rivalRef.current?.setAttribute('opacity', opacidade)
  }
  useMotionValueEvent(comprimento, 'change', posicionar)
  // Posiciona já no primeiro quadro, antes de qualquer scroll (o evento 'change' só vem quando o valor muda).
  useLayoutEffect(() => posicionar(comprimento.get()))

  return (
    <>
      <defs>
        {/* O xadrez das linhas de largada e chegada: um ladrilho de 8 × 8 px com dois quadrados escuros em diagonal
            sobre o fundo claro. userSpaceOnUse: o ladrilho é medido em px da página, e não no tamanho do traço. */}
        <pattern id="pista-xadrez" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#f2f2f2" />
          <rect width="4" height="4" fill="#16181c" />
          <rect x="4" y="4" width="4" height="4" fill="#16181c" />
        </pattern>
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

      {/* A PISTA, minimalista: três traços sobre o mesmo caminho, do mais largo (embaixo) ao mais fino (em cima).
            Cada traço cobre o miolo do anterior; o que sobra dele na beirada vira uma camada:
              1. o meio-fio: um traço cinza, LARGURA_PISTA de largura;
              2. o leito: um traço escuro MEIO_FIO * 2 px mais estreito, que cobre o miolo do meio-fio. Sobram MEIO_FIO
                 px de cada lado: os dois meios-fios cinza;
              3. as listras brancas no centro, tracejadas (stroke-dasharray: traço e vão). */}
      <g className="pista">
        {/* Calçada em três camadas, da mais larga para a mais estreita: a guia (borda de fora), o piso, e as juntas.
            As juntas são um tracejado com traços de 1 px atravessando toda a largura; o asfalto, desenhado por cima,
            esconde a parte do meio e sobram só os risquinhos na calçada, como placas de concreto. */}
        <path className="pista__guia" d={dPista} strokeWidth={LARGURA_PISTA + CALCADA * 2} />
        <path className="pista__calcada" d={dPista} strokeWidth={LARGURA_PISTA + CALCADA * 2 - 2} />
        <path className="pista__juntas" d={dPista} strokeWidth={LARGURA_PISTA + CALCADA * 2 - 2} />
        <path className="pista__meio-fio" d={dPista} strokeWidth={LARGURA_PISTA} />
        <path className="pista__leito" d={dPista} strokeWidth={LARGURA_PISTA - MEIO_FIO * 2} />
        <path className="pista__listras" d={dPista} />
        {largada && <path className="pista__xadrez" d={trecho(0, XADREZ)} strokeWidth={LARGURA_PISTA} />}
        {chegada && (
          <path className="pista__xadrez" d={trecho(geo.total - XADREZ, geo.total)} strokeWidth={LARGURA_PISTA} />
        )}
      </g>

      {children}

      {/* O rastro do LED: uma luz azul fina no meio da pista, desenhada só até onde o carro já passou. */}
      {/* O brilho é um segundo traço, largo e transparente, por baixo: mais leve que um filtro de blur, que seria
            recalculado a cada quadro sobre um caminho do tamanho da página inteira. */}
      <motion.g style={{ opacity: rastrosVisiveis }}>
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
      </motion.g>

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
    </>
  )
}
