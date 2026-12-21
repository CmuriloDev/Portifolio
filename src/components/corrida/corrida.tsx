import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { PX, naGrade } from '../../efeitos/pixel'
import { LARGURA_PISTA, LEITURA, MOLA, RETA_DO_TOPO, interpolar, medir, type Geometria } from './geometria'
import { CHEGADA } from './pista-pixel'
import { Pista } from './pista'
import { BandeiraDeChegada } from './bandeira-de-chegada'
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

/** Em que ponto do site inteiro (0 a 1) este trecho começa: antes dele vem a Curva. Só a disputa entre os carros usa. */
const INICIO_NO_SITE = 0.25

export default function Corrida({ children }: { children: ReactNode }) {
  const raizRef = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<Geometria | null>(null)
  const reduzido = useReducedMotion()

  // useLayoutEffect mede antes da pintura, e o ResizeObserver mede de novo sempre que o tamanho do rastro muda
  // (janela redimensionada, fonte carregada, imagem que terminou de chegar...).
  useLayoutEffect(() => {
    const raiz = raizRef.current
    if (!raiz) return
    // ladoInicial 1: começa pela margem direita, onde a Curva (o trecho de cima) entrega a pista.
    // acima: o caminho começa uma tela acima, na reta do topo da Stack, sobre a última tela da Curva. É dali que os
    // carros vêm: com o caminho emprestado, a Corrida os recebe no mesmo ponto em que a Curva os larga.
    // Com movimento reduzido, a Curva não tem pista: nada a emprestar.
    const remedir = () =>
      setGeo(medir(raiz, 1, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : innerHeight - RETA_DO_TOPO))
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
  // Passo 3 (antes do 2): a mola vai no SCROLL, e não no comprimento, com a MESMA MOLA da Curva. Os dois trechos leem o
  // mesmo scroll suavizado: na emenda, os carros dos dois estão no mesmo ponto no mesmo quadro.
  const scrollSuave = useSpring(scrollY, MOLA)

  // Passo 2 em ação: scroll da página → posição da linha de leitura dentro do caminho → comprimento do caminho.
  // O topo do caminho é o topo do rastro menos o trecho emprestado (geo.acima). scrollY (o real) entra só para achar
  // o topo na página: getBoundingClientRect é relativo à tela de AGORA, não à suavizada.
  const comprimento = useTransform(scrollSuave, (y) => {
    const el = raiz.current
    if (!el) return 0
    const topo = el.getBoundingClientRect().top + scrollY.get() - geo.acima
    return interpolar(y + innerHeight * LEITURA - topo, geo.entrada, geo.saida)
  })

  return (
    <svg
      className="corrida__svg"
      style={{ top: -geo.acima }}
      width={geo.largura}
      height={geo.altura}
      viewBox={`0 0 ${geo.largura} ${geo.altura}`}
      aria-hidden="true"
    >
      {/* Este trecho é o fim do site: começa em INICIO_NO_SITE e vai até 1. Termina na chegada quadriculada. */}
      <Pista
        geo={geo}
        comprimento={comprimento}
        estatico={estatico}
        noSite={(c) => INICIO_NO_SITE + (1 - INICIO_NO_SITE) * Math.min(1, c / geo.total)}
        chegada
      >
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
      </Pista>
    </svg>
  )
}
