import { useEffect, useRef, useState, type RefObject } from 'react'
import { useMotionValueEvent, useScroll, type MotionValue } from 'motion/react'
import type { Geometria } from './geometria'
import { SKYLINE, SUPRA } from './carros'

/** Quantos Capítulos a Narrativa tem: a última volta. */
const TOTAL_DE_VOLTAS = 7
/** Quantos blocos tem a barra do velocímetro. */
const BLOCOS = 10
/** A velocidade máxima mostrada, em km/h, quando o carro está a toda (velocidade = 1). */
const KMH_MAXIMO = 300

/** Os pontos do mini-mapa: quem os posiciona é o posicionar() do Percurso, o mesmo que move os carros. */
export interface PontosDoMapa {
  skyline: SVGLineElement | null
  supra: SVGLineElement | null
}

/**
 * O painel de jogo (o "HUD"): fixo no canto da tela enquanto a pista está visível. Ele mostra a CORRIDA, como a
 * transmissão de TV de uma prova, e não um jogador: a volta (o Capítulo atual), a velocidade da prova e o mini-mapa
 * com os dois carros. A cada Capítulo novo, um "CHECKPOINT!" pisca no topo.
 *
 * Quem é dono do quê (ADR 0001): o velocímetro escreve direto no DOM a partir de um MotionValue (velocidade), sem
 * re-render a cada quadro; a volta é estado do React, porque muda raramente (7 vezes na página inteira).
 */
export function Painel({
  geo,
  raiz,
  velocidade,
  pontosRef,
}: {
  geo: Geometria
  raiz: RefObject<HTMLDivElement | null>
  velocidade: MotionValue<number>
  pontosRef: RefObject<PontosDoMapa>
}) {
  const [ativo, setAtivo] = useState(false)
  const [volta, setVolta] = useState<{ numero: number; titulo: string } | null>(null)
  const kmhRef = useRef<HTMLSpanElement>(null)
  const blocosRef = useRef<HTMLSpanElement>(null)
  const { scrollY } = useScroll()

  // O painel só aparece enquanto a pista está na tela.
  useEffect(() => {
    const el = raiz.current
    if (!el) return
    const observador = new IntersectionObserver(([e]) => setAtivo(e.isIntersecting))
    observador.observe(el)
    return () => observador.disconnect()
  }, [raiz])

  // A volta: o último Capítulo cujo topo já passou da linha de leitura (60% da tela). Cada Capítulo se identifica
  // pelos atributos data-volta e data-titulo (ver Capitulo, em capitulos.tsx): o painel não precisa conhecer a lista.
  const medirVolta = () => {
    const capitulos = raiz.current?.querySelectorAll<HTMLElement>('[data-volta]') ?? []
    let atual: HTMLElement | null = null
    for (const c of capitulos) if (c.getBoundingClientRect().top <= innerHeight * 0.6) atual = c
    const numero = Number(atual?.dataset.volta ?? 0)
    // Só muda o estado quando a volta muda de fato: setState com o mesmo número a cada scroll seria re-render à toa.
    if (numero && numero !== volta?.numero) setVolta({ numero, titulo: atual!.dataset.titulo ?? '' })
  }
  useMotionValueEvent(scrollY, 'change', medirVolta)

  // O velocímetro: o número e quantos blocos da barra acendem.
  useMotionValueEvent(velocidade, 'change', (v) => {
    if (kmhRef.current) kmhRef.current.textContent = String(Math.round(v * KMH_MAXIMO)).padStart(3, '0')
    const acesos = Math.round(v * BLOCOS)
    blocosRef.current?.querySelectorAll('span').forEach((b, i) => b.toggleAttribute('data-aceso', i < acesos))
  })

  return (
    <div className={`painel${ativo ? ' painel--ativo' : ''}`} aria-hidden="true">
      {/* O CHECKPOINT: key={volta} faz o React recriar o elemento a cada volta nova, e um elemento novo recomeça a
          animação CSS do zero. Ele some sozinho no fim da animação (forwards). */}
      {volta && (
        <div key={volta.numero} className="painel__checkpoint">
          <strong>CHECKPOINT!</strong>
          <span>{volta.titulo}</span>
        </div>
      )}

      <div className="painel__caixa">
        <div className="painel__volta">
          <span className="painel__rotulo">Volta</span>
          <strong>
            {volta?.numero ?? 3}/{TOTAL_DE_VOLTAS}
          </strong>
        </div>

        <div className="painel__velocidade">
          <span className="painel__rotulo">km/h</span>
          <strong ref={kmhRef}>000</strong>
          <span ref={blocosRef} className="painel__barra">
            {Array.from({ length: BLOCOS }, (_, i) => (
              <span key={i} />
            ))}
          </span>
        </div>

        {/* O mini-mapa: a pista inteira, achatada na caixa (preserveAspectRatio="none": a página é muito mais alta
            que larga, e o mapa é um esquema, não uma planta). vector-effect: non-scaling-stroke mantém a espessura
            do traço em px de tela, sem achatar junto. Os carros são linhas de comprimento zero com ponta quadrada:
            viram quadrados perfeitos de pixel art, que o achatamento também não deforma. */}
        <svg className="painel__mapa" viewBox={`0 0 ${geo.largura} ${geo.altura}`} preserveAspectRatio="none">
          <path d={geo.d} />
          <line ref={(el) => void (pontosRef.current.supra = el)} style={{ stroke: SUPRA.neon }} />
          <line ref={(el) => void (pontosRef.current.skyline = el)} style={{ stroke: SKYLINE.neon }} />
        </svg>
      </div>
    </div>
  )
}
