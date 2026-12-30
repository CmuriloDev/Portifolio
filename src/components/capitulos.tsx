import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import {
  m,
  animate,
  AnimatePresence,
  useAnimationFrame,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from 'motion/react'
import { contato, experiencias, formacao, obras, publicacao, stack, type Marco } from '../dados/curriculo'
import charger from '../../photos/charger-mascote.webp'
import moldura from '../../photos/card-moldura.webp'
import daytona from '../../photos/daytona-arrancada.webp'
import mazda from '../../photos/mazda-mascote.webp'
import { escolherResolucao, useQuadros } from './quadros'
import type { CSSProperties } from 'react'
import { lugares, usaFerramenta } from '../dados/uso'
import { duracaoEmMeses, duracaoPorExtenso } from '../dados/datas'
import Contador from './contador'
import { grupo, item } from './variantes'
import './capitulos.css'

/**
 * Os Capítulos 3 a 7 da Narrativa: Stack, Experiência, Projetos, Educação e Contato.
 *
 * Todos falam a língua da folha técnica do Sobre: o neon azul como destaque, réguas finas com um trecho de neon no
 * começo, rótulos em fonte de código e linhas de ficha com pontilhado. Nada de cards arredondados: o que separa os
 * blocos são as réguas e o espaço. E cada Capítulo mostra informação real tirada do currículo (durações calculadas
 * pelas datas, onde cada ferramenta foi usada, os números do artigo), não enfeite.
 *
 * Quem anima aqui é o Motion (ver ADR 0001: interface, entradas e microinterações são dele). Nenhum elemento destes
 * Capítulos é tocado por laço rAF próprio, então não há disputa pelo transform.
 */

/** Cada letra do título nasce abaixo da linha (y: 110%) e sobe; o overflow: hidden do pai esconde o que está abaixo. */
const letras: Variants = { oculto: {}, visivel: { transition: { staggerChildren: 0.035 } } }
const letra: Variants = {
  oculto: { y: '110%' },
  visivel: { y: '0%', transition: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] } },
}

/** O palco de um Capítulo que para: uma tela de altura, grudada no topo (sticky) enquanto a seção alta passa. */
function Palco({ ativo, children }: { ativo: boolean; children: ReactNode }) {
  return ativo ? <div className="capitulo__palco">{children}</div> : <>{children}</>
}

// ---------- Peças comuns ----------

/**
 * A casca de todo Capítulo:
 *  - whileInView="visivel": quando 20% da seção aparece, o Motion leva os filhos ao estado 'visivel' (uma vez só);
 *  - o número gigante ao fundo anda com o scroll (parallax): useScroll mede o progresso da seção passando pela tela
 *    (0 = entrando por baixo, 1 = saindo por cima) e useTransform converte esse progresso em deslocamento.
 */
export function Capitulo(props: {
  id: string
  numero: string
  titulo: string
  escuro?: boolean
  /** Com etapas, o Capítulo PARA na tela: a seção fica com 'etapas' telas de altura, o conteúdo gruda (sticky) e
   *  recebe o progresso da rolagem dentro dela (0 a 1), como a Stack faz dentro da Curva. */
  etapas?: number
  children: ReactNode | ((progresso: MotionValue<number>) => ReactNode)
}) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const yFundo = useTransform(scrollYProgress, [0, 1], ['-25%', '25%'])
  // O progresso da parada: 0 quando o topo da seção chega no topo da tela, 1 quando o fim dela chega no fim da tela
  // (é o trecho em que o conteúdo fica grudado).
  // Só o Capítulo que para na tela (etapas) precisa desse progresso. Nos outros, o useScroll fica sem alvo (target
  // undefined): aí ele só lê a rolagem da página, sem medir a posição da seção a cada quadro (que é o que custa).
  const { scrollYProgress: progresso } = useScroll(
    props.etapas ? { target: ref, offset: ['start start', 'end end'] } : undefined,
  )
  const conteudo = typeof props.children === 'function' ? props.children(progresso) : props.children

  return (
    <m.section
      ref={ref}
      id={props.id}
      className={`capitulo${props.escuro ? ' capitulo--escuro' : ''}${props.etapas ? ' capitulo--parado' : ''}`}
      style={props.etapas ? ({ '--etapas': props.etapas } as CSSProperties) : undefined}
      initial="oculto"
      whileInView="visivel"
      // Entra quando a seção passa da linha a 80% da altura da tela (margin encolhe a área da tela em 20% por baixo).
      // Não 'amount': numa seção mais alta que a tela (Projetos no celular), 20% dela nunca cabe na tela de uma vez.
      viewport={{ once: true, margin: '0px 0px -20% 0px' }}
    >
      <m.span className="capitulo__fundo" style={{ y: yFundo }} aria-hidden="true">
        {props.numero}
      </m.span>

      {/* Com etapas, cabeçalho e conteúdo ficam dentro do palco, a parte que gruda na tela. */}
      <Palco ativo={!!props.etapas}>
      <header className="capitulo__cabeca">
        <m.span className="capitulo__numero" variants={item}>
          {props.numero}
        </m.span>
        {/* aria-label lê o título inteiro; as letras soltas ficam escondidas do leitor de tela. */}
        <m.h2 className="capitulo__titulo" variants={letras} aria-label={props.titulo}>
          {[...props.titulo].map((c, i) => (
            <span key={i} className="capitulo__letra-caixa" aria-hidden="true">
              <m.span className="capitulo__letra" variants={letra}>
                {c}
              </m.span>
            </span>
          ))}
        </m.h2>
      </header>
      {conteudo}
      </Palco>
    </m.section>
  )
}

// ---------- Peças comuns ----------

const periodo = (m: { inicio: string; fim?: string }) => `${m.inicio} – ${m.fim ?? 'Presente'}`
const doisDigitos = (n: number) => String(n).padStart(2, '0')

/** A régua de seção: índice e título numa linha, com o trecho de neon no começo da linha de baixo (como no Sobre). */
function Regua({ indice, titulo, extra }: { indice: string; titulo: string; extra?: ReactNode }) {
  return (
    <header className="regua">
      <span className="regua__indice">{indice}</span>
      <h3 className="regua__titulo">{titulo}</h3>
      {extra && <span className="regua__extra">{extra}</span>}
    </header>
  )
}

/** As tecnologias como uma linha de texto em fonte de código, separadas por barras: sem etiquetas. */
function Tecnologias({ itens }: { itens: string[] }) {
  return (
    <p className="tecnologias">
      {itens.map((t, i) => (
        <span key={t}>
          {i > 0 && <span className="tecnologias__barra"> / </span>}
          {t}
        </span>
      ))}
    </p>
  )
}


// ---------- 03 · Stack ----------

/**
 * A Stack é UM card só, que troca com a rolagem: a Curva para a faixa na Stack por algumas telas (a "parada") e
 * entrega o progresso dela (`etapa`, de 0 a 1). Cada grupo de ferramentas ocupa uma fatia igual desse progresso:
 * com 5 grupos, de 0 a 0,2 é o primeiro, de 0,2 a 0,4 o segundo... O nome do grupo só aparece no card (troca junto
 * com ele); a barra de segmentos embaixo mostra em que grupo estamos e quanto falta para o próximo.
 *
 * Ao lado, o painel "Onde usei": a ferramenta em foco (mouse ou teclado) acende os lugares do currículo em que ela
 * aparece. Sem `etapa` (movimento reduzido: a Curva vira página comum), os cards aparecem todos, um embaixo do outro.
 */
export function Stack({ etapa }: { etapa?: MotionValue<number> }) {
  const [foco, setFoco] = useState(stack[0].itens[0])

  return (
    <Capitulo id="stack" numero="03" titulo="Stack">
      <m.div className="stack" variants={grupo}>
        <m.div className="stack__palco" variants={item}>
          {etapa ? (
            <CarrosselDaStack etapa={etapa} foco={foco} setFoco={setFoco} />
          ) : (
            <div className="stack__lista">
              {stack.map((g, i) => (
                <CardDoGrupo key={g.grupo} indice={i} foco={foco} setFoco={setFoco} />
              ))}
            </div>
          )}
        </m.div>
        <div className="stack__lateral">
          <PainelOndeUsei foco={foco} />
        </div>
      </m.div>
    </Capitulo>
  )
}

const ABERTURA_DO_CARROSSEL = 360 / stack.length // o ângulo entre um card e o seguinte (60° com 6 grupos)

/**
 * A Stack como um carrossel 3D: os cards dos grupos em volta de um eixo, separados por um vão, e a rolagem gira o
 * carrossel. Ao atravessar a Stack, ele dá a volta até o último grupo; o card que está de frente é o grupo atual, e
 * o painel "Onde usei" passa para a primeira ferramenta dele.
 */
function CarrosselDaStack({ etapa, foco, setFoco }: { etapa: MotionValue<number>; foco: string; setFoco: (t: string) => void }) {
  const total = stack.length
  const [frente, setFrente] = useState(0)
  // O giro: de 0 (o primeiro grupo de frente) até o último grupo de frente, no sentido anti-horário. A mola suaviza
  // os trancos da rodinha do mouse sem atrasar demais.
  // No celular o card da frente ocupa a coluna toda, e um giro parado no meio mostraria dois meios-cards cortados.
  // Lá o giro é magnético: em cada trecho de rolagem o card fica parado de frente e só gira entre 35% e 65% do trecho
  // (smoothstep, que começa e termina devagar). No desktop o giro segue a rolagem direto, como sempre foi.
  const [magnetico] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const giroBruto = useTransform(etapa, (f) => {
    const x = f * (total - 1)
    if (!magnetico) return -x * ABERTURA_DO_CARROSSEL
    const n = Math.floor(x)
    const t = Math.min(1, Math.max(0, (x - n - 0.35) / 0.3))
    return -(n + t * t * (3 - 2 * t)) * ABERTURA_DO_CARROSSEL
  })
  const giro = useSpring(giroBruto, { stiffness: 120, damping: 24, mass: 0.6 })

  // O grupo de frente muda quando o giro passa da metade do caminho até o próximo card.
  useMotionValueEvent(giro, 'change', (g) => {
    const i = Math.min(total - 1, Math.max(0, Math.round(-g / ABERTURA_DO_CARROSSEL)))
    if (i !== frente) {
      setFrente(i)
      setFoco(stack[i].itens[0])
    }
  })

  return (
    <div className="carrossel">
      <div className="carrossel__palco">
        {/* O eixo: gira inteiro (rotateY); cada card fica preso nele, no seu ângulo, afastado do centro. */}
        <m.div className="carrossel__eixo" style={{ rotateY: giro }}>
          {stack.map((g, i) => (
            <CardDoCarrossel key={g.chave} indice={i} giro={giro} deFrente={i === frente} foco={foco} setFoco={setFoco} />
          ))}
        </m.div>
      </div>
      {/* Onde estamos: um traço por grupo, o de frente aceso. */}
      <div className="carrossel__marcas" aria-hidden="true">
        {stack.map((g, i) => (
          <span key={g.chave} className={i === frente ? 'carrossel__marca carrossel__marca--atual' : 'carrossel__marca'}>
            {g.grupo}
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Um card do carrossel. O transform o gira para o seu lugar (rotateY) e o afasta do centro (translateZ, o raio).
 * A opacidade sai do ângulo dele em relação à frente: o de frente aceso, os do lado meio apagados e os de trás
 * quase sumindo. Só o de frente aceita clique e Tab: os outros são vitrine.
 */
function CardDoCarrossel(props: {
  indice: number
  giro: MotionValue<number>
  deFrente: boolean
  foco: string
  setFoco: (t: string) => void
}) {
  const { indice, giro, deFrente, foco, setFoco } = props
  const angulo = indice * ABERTURA_DO_CARROSSEL
  const opacity = useTransform(giro, (g) => {
    const c = Math.cos(((angulo + g) * Math.PI) / 180) // 1 de frente, 0 de lado, -1 atrás
    return 0.08 + 0.92 * ((c + 1) / 2) ** 2.2
  })

  return (
    <m.article
      className="stack__card carrossel__card moldura-hud"
      style={{ ...({ '--moldura': `url(${moldura})`, '--angulo': `${angulo}deg` } as CSSProperties), opacity }}
      aria-hidden={!deFrente}
      inert={!deFrente}
    >
      <div className="stack__card-texto">
        <ConteudoDoGrupo indice={indice} foco={foco} setFoco={setFoco} />
      </div>
    </m.article>
  )
}

/**
 * O mascote: um Charger 1970 (photos/charger-mascote.webp) estacionado em cima do painel. Em loop (como um GIF),
 * ele faz um burnout, arranca até o fim do painel, freia na beira e volta de ré, envergonhado, com as rodas girando.
 * Decorativo: o leitor de tela não o vê. A fumaça fica fora do carro (não vai junto quando ele arranca), e cada roda
 * é um círculo que mostra o próprio aro recortado da mesma imagem (background), para girar sozinha.
 */
/**
 * O Mazda estacionado na borda de cima do card de Projetos. Ele começa logo depois de onde termina o título do
 * Capítulo ("Projetos"), anda até o fim do card e volta de ré (o roteiro em CSS: @keyframes mascote). A pista é um
 * container (container-type): 100cqw é a largura do card, e --recuo-borda (medido aqui) é onde o carro larga.
 */
function MascoteMazda() {
  const pista = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = pista.current
    if (!el) return
    const medir = () => {
      const titulo = el.closest('.capitulo')?.querySelector('.capitulo__titulo')
      if (!titulo) return
      // A distância entre o começo do card e o fim do título, mais uma folga; nunca menos que a folga.
      const recuo = titulo.getBoundingClientRect().right - el.getBoundingClientRect().left + 24
      el.style.setProperty('--recuo-borda', `${Math.max(16, Math.round(recuo))}px`)
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  return (
    <div className="charger-pista" ref={pista} aria-hidden="true">
      <span className="stack__fumaca">
        <i />
        <i />
        <i />
      </span>
      <div className="stack__mascote" style={{ '--imagem': `url(${mazda})` } as CSSProperties}>
        <img src={mazda} alt="" width="720" height="194" />
        <span className="stack__roda stack__roda--tras" />
        <span className="stack__roda stack__roda--frente" />
      </div>
    </div>
  )
}

/** Um card: o grupo de ferramentas, enquadrado (as marcas de canto do Sobre). */
/** O card completo (moldura + conteúdo): usado na lista empilhada, quando o movimento está reduzido. */
function CardDoGrupo(props: { indice: number; foco: string; setFoco: (t: string) => void }) {
  return (
    <article className="stack__card moldura-hud" style={{ '--moldura': `url(${moldura})` } as CSSProperties}>
      <div className="stack__card-texto">
        <ConteudoDoGrupo {...props} />
      </div>
    </article>
  )
}

/** O que muda de um grupo para o outro: nome, frase de uso e ferramentas. */
function ConteudoDoGrupo({ indice, foco, setFoco }: { indice: number; foco: string; setFoco: (t: string) => void }) {
  const g = stack[indice]
  return (
    <>
      <h3 className="stack__card-titulo">{g.grupo}</h3>
      <p className="stack__uso">{g.uso}</p>
      <ul className="stack__itens">
        {g.itens.map((t) => (
          <li key={t}>
            {/* Um botão: recebe foco pelo teclado (Tab) e o leitor de tela anuncia; o mouse em cima também vale.
                aria-pressed diz qual está selecionada. */}
            <button
              type="button"
              className="stack__item"
              aria-pressed={foco === t}
              onPointerEnter={() => setFoco(t)}
              onFocus={() => setFoco(t)}
              onClick={() => setFoco(t)}
            >
              {t}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function PainelOndeUsei({ foco }: { foco: string }) {
  const usados = lugares.filter((l) => usaFerramenta(l, foco))
  return (
    // aria-live faz o leitor de tela ler a mudança quando a ferramenta em foco troca.
    <m.aside className="stack__painel" variants={item} aria-live="polite">
      <p className="rotulo">Onde usei</p>
      <p className="stack__foco">{foco}</p>
      <ul className="ficha stack__lugares">
        {lugares.map((l) => {
          const usa = usados.includes(l)
          return (
            <li key={l.nome} className={usa ? 'ficha__linha ativo' : 'ficha__linha'}>
              <span className="ficha__rotulo">{l.tipo}</span>
              <span className="ficha__valor">
                {l.nome} <span className="stack__marca" aria-label={usa ? 'usada' : 'não usada'}>{usa ? '●' : '○'}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="stack__nota">
        {usados.length === 0
          ? 'Fora das experiências e projetos descritos neste portfólio.'
          : `Presente em ${usados.length} de ${lugares.length} experiências, projetos e publicações.`}
      </p>
    </m.aside>
  )
}

// ---------- 04 · Experiência ----------

/** Um marco da linha do tempo: o período e a duração à esquerda (no trilho, com o nó), o conteúdo à direita. */
/**
 * Um número da experiência como indicador: o valor grande em neon, que conta do zero até ele quando aparece na tela
 * (useInView, uma vez só), e a legenda embaixo. "83%" vira o 83 que anima mais o sufixo "%" parado. animate() leva o
 * MotionValue de 0 ao alvo, e o motion.span mostra o MotionValue direto, sem renderizar o React a cada passo.
 */
function Indicador({ valor, legenda }: { valor: string; legenda: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const visto = useInView(ref, { once: true, margin: '0px 0px -15% 0px' })
  const reduzido = useReducedMotion()
  const [, digitos = '', sufixo = valor] = valor.match(/^(\d+)(.*)$/) ?? []
  const alvo = Number(digitos)
  const contagem = useMotionValue(reduzido || !digitos ? alvo : 0)
  const texto = useTransform(contagem, (v) => String(Math.round(v)))

  useEffect(() => {
    if (!visto || reduzido || !digitos) return
    const controle = animate(contagem, alvo, { duration: 1.6, ease: [0.16, 1, 0.3, 1] })
    return () => controle.stop()
  }, [visto, reduzido, digitos, alvo, contagem])

  return (
    <div ref={ref} className="indicador">
      <strong>
        {digitos ? <m.span>{texto}</m.span> : null}
        {sufixo}
      </strong>
      <span>{legenda}</span>
    </div>
  )
}

function MarcoExperiencia({ marco }: { marco: Marco }) {
  const atual = !marco.fim
  // A ordem em que um recrutador lê: quando (discreto), o cargo (o maior texto), a empresa, a frase de impacto e os
  // feitos; à direita, a ficha técnica (os números e as ferramentas).
  return (
    <m.article className={`marco${atual ? ' marco--atual' : ''}`} variants={item}>
      <div className="marco__grade">
        <div className="marco__corpo">
          <p className="marco__quando">
            {atual && (
              <span className="marco__atual">
                <span className="marco__pulso" aria-hidden="true" /> Atual
              </span>
            )}
            <span>
              {periodo(marco)} · {duracaoPorExtenso(duracaoEmMeses(marco))}
              {marco.cidade && ` · ${marco.cidade}`}
            </span>
          </p>
          <h3 className="marco__cargo">{marco.papel}</h3>
          <p className="marco__empresa">{marco.lugar}</p>
          {marco.resumo && <p className="marco__resumo">{marco.resumo}</p>}
          <ol className="marco__feitos">
            {marco.feitos.map((f, i) => (
              <FeitoRevelado key={f} texto={f} indice={i} />
            ))}
          </ol>
        </div>
        <aside className="marco__ficha">
          {marco.numeros && (
            <div className="painel">
              {marco.numeros.map((n) => (
                <Indicador key={n.legenda} valor={n.valor} legenda={n.legenda} />
              ))}
            </div>
          )}
          {marco.tecnologias && (
            <div className="marco__ferramentas">
              <p className="rotulo">Ferramentas</p>
              <ul>
                {marco.tecnologias.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </m.article>
  )
}

/** Uma roda que gira: o aro recortado da própria imagem do carro (ver .roda no CSS), girado pelo valor de giro. */
function Roda({ lado, giro }: { lado: 'tras' | 'frente'; giro: MotionValue<number> }) {
  return <m.span className={`roda roda--${lado}`} style={{ rotate: giro }} />
}

/** O comprimento da pista, em px do chão: da largada até a chegada. */
const PISTA = 6000
/** A distância entre duas luzes de poste no chão, em px do chão (o mesmo do CSS: .arrancada__luzes). */
const ENTRE_POSTES = 520

/**
 * A arrancada entre duas experiências, com a câmera acompanhando os carros. A rolagem conduz tudo (useScroll, de 0 a 1
 * enquanto a faixa atravessa a tela):
 *   0 → VERDE        burnout parado na largada, e a árvore acende: vermelha, amarelas, verde;
 *   VERDE → CHEGADA  a corrida: os carros aceleram e a câmera vai junto (o mundo — chão, luzes, largada — anda para
 *                    trás); o Charger empina na saída e vai abrindo vantagem; a velocidade sobe até o extremo
 *                    (borrão, vento, tremor da câmera, bordas escurecendo);
 *   CHEGADA → 1      o Charger cruza a linha de chegada primeiro: a bandeira quadriculada tremula
 *                    indicando o vencedor; os dois desaceleram.
 * Tudo é calculado em px: a distância de cada carro no chão (desde a largada) e a posição da câmera.
 */
function Arrancada() {
  const trilho = useRef<HTMLDivElement>(null)
  const pista = useRef<HTMLDivElement>(null)
  const reduzido = useReducedMotion()
  const { scrollYProgress: p } = useScroll({ target: trilho, offset: ['start 85%', 'end 20%'] })

  const VERDE = 0.3
  const CHEGADA = 0.82
  const luzes = [
    useTransform(p, [0.07, 0.08, VERDE - 0.005, VERDE], [0.12, 1, 1, 0.12]),
    useTransform(p, [0.14, 0.15, VERDE - 0.005, VERDE], [0.12, 1, 1, 0.12]),
    useTransform(p, [0.21, 0.22, VERDE - 0.005, VERDE], [0.12, 1, 1, 0.12]),
  ]
  const verde = useTransform(p, [VERDE - 0.01, VERDE], [0.12, 1])

  /**
   * Onde está tudo, para um progresso v: u é a corrida (0 na largada, 1 quando o Charger cruza a chegada) e w é a
   * desaceleração depois dela. O Charger percorre PISTA·u² (acelera o tempo todo). Na tela, ele fica a até 35% da
   * largura à frente de onde largou (a câmera não o perde de vista) e o Daytona, a 9%: a câmera é o que sobra.
   */
  const cena = (v: number) => {
    const largura = pista.current?.clientWidth ?? 1200
    const u = Math.min(1, Math.max(0, (v - VERDE) / (CHEGADA - VERDE)))
    const w = Math.min(1, Math.max(0, (v - CHEGADA) / (1 - CHEGADA)))
    const freia = 1 - (1 - w) * (1 - w)
    const charger = PISTA * u * u + 900 * freia
    const telaCharger = largura * (0.35 * u * u + 0.05 * freia)
    const telaDaytona = largura * (0.09 * u * u + 0.12 * freia)
    const camera = charger - telaCharger
    // O Daytona está na faixa de trás, que na tela anda ~80% (a perspectiva): no chão, ele está em camera + tela/0,8.
    const daytona = camera + telaDaytona / 0.8
    // A velocidade, de 0 a 1: cresce com a corrida (a derivada de u² é 2u) e cai na desaceleração.
    const velocidade = v < CHEGADA ? u : 1 - freia * 0.85
    return { charger, daytona, camera, telaCharger, telaDaytona, velocidade }
  }

  const xCharger = useTransform(p, (v) => cena(v).telaCharger)
  const xDaytona = useTransform(p, (v) => cena(v).telaDaytona)
  const xMundo = useTransform(p, (v) => -cena(v).camera)
  // A árvore e a bandeira ficam de pé, fora do chão: elas leem onde as linhas de largada e de chegada (que estão no
  // chão, em perspectiva) foram parar na tela, e se colocam ali. Assim não escorregam em relação às linhas.
  const largada = useRef<HTMLSpanElement>(null)
  const chegada = useRef<HTMLSpanElement>(null)
  const arvore = useRef<HTMLDivElement>(null)
  const bandeira = useRef<HTMLDivElement>(null)
  const acompanharLinhas = () => {
    const base = pista.current
    if (!base || !largada.current || !chegada.current) return
    const caixa = base.getBoundingClientRect()
    const escala = caixa.width / base.offsetWidth || 1
    const l = largada.current.getBoundingClientRect()
    const c = chegada.current.getBoundingClientRect()
    // A linha foge para o fundo inclinada: o canto de cima (o fundo da pista) é o left do retângulo.
    if (arvore.current) arvore.current.style.left = `${((l.left + l.right) / 2 - caixa.left) / escala}px`
    // A bandeira acompanha a linha, mas não sai pela esquerda: depois que a linha passa, ela fica na borda, ainda
    // visível (no celular a linha passa rápido).
    if (bandeira.current) bandeira.current.style.left = `${Math.max(8, (c.left - caixa.left) / escala)}px`
  }
  // O evento chega antes de o Motion escrever o novo x do mundo no DOM: medir na hora leria a posição velha. O
  // requestAnimationFrame adia a medida para o próximo quadro, quando o x novo já foi aplicado.
  useMotionValueEvent(xMundo, 'change', () => requestAnimationFrame(acompanharLinhas))
  useEffect(() => {
    acompanharLinhas()
    window.addEventListener('resize', acompanharLinhas)
    return () => window.removeEventListener('resize', acompanharLinhas)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const velocidade = useTransform(p, (v) => (v < VERDE ? 0 : cena(v).velocidade))
  // O Charger venceu quando cruza a linha de chegada (u = 1).
  const vitoria = useTransform(p, [CHEGADA - 0.005, CHEGADA + 0.01], [0, 1])
  const bandeiraAcesa = useTransform(vitoria, [0, 1], [0.55, 1])

  // O empinar: o bico sobe logo na arrancada, segura e assenta. O reflexo no asfalto gira ao contrário (é o espelho).
  // O empinar dura quase metade da corrida (de VERDE até ~60% dela), oscilando um pouco enquanto segura no alto, e
  // assenta antes da velocidade máxima.
  const empina = useTransform(
    p,
    [VERDE, VERDE + 0.04, VERDE + 0.12, VERDE + 0.2, VERDE + 0.27, VERDE + 0.33],
    [0, -14, -11, -13, -8, 0],
  )
  const empinaReflexo = useTransform(empina, (g) => -g)
  const sombraCharger = useTransform(empina, [0, -14], [1, 0.55])
  const sombraChargerLargura = useTransform(empina, [0, -14], [1, 0.8])
  // Antes do verde, o burnout: as rodas de trás giram no lugar e os carros tremem. Depois, as rodas giram com a
  // distância (uma volta a cada ~160 px de chão).
  const tremor = useTransform(p, (v) => (v < VERDE ? Math.sin(v * 1400) * 1.2 : 0))
  const giroBurnout = (v: number) => Math.min(v, VERDE) * 9000
  const giroTrasCharger = useTransform(p, (v) => giroBurnout(v) + cena(v).charger * 2.2)
  const giroFrenteCharger = useTransform(p, (v) => cena(v).charger * 2.2)
  const giroTrasDaytona = useTransform(p, (v) => giroBurnout(v) * 0.9 + cena(v).daytona * 2.2)
  const giroFrenteDaytona = useTransform(p, (v) => cena(v).daytona * 2.2)
  const fumaca = useTransform(p, [0.03, 0.12, VERDE, VERDE + 0.08], [0, 1, 1, 0])
  const farol = useTransform(p, [0, 0.05], [0.35, 1])

  // A sensação de velocidade: o borrão de movimento (só na horizontal), o vento, as bordas escurecendo (como o túnel
  // de visão em alta velocidade), um leve afastar da câmera e o tremor dela.
  const vento = useTransform(velocidade, [0, 0.2, 1], [0, 0.45, 1])
  const vinheta = useTransform(velocidade, [0.3, 1], [0, 1])
  const afasta = useTransform(velocidade, [0, 1], [1, 0.93])
  const tremeCamera = useTransform(p, (v) => {
    const vel = v < VERDE ? 0 : cena(v).velocidade
    return Math.sin(v * 5200) * vel * vel * 2.2
  })
  const borraoCharger = useRef<SVGFEGaussianBlurElement>(null)
  const borraoDaytona = useRef<SVGFEGaussianBlurElement>(null)
  // O borrão é um filtro SVG (feGaussianBlur com desvio só em x): o atributo não é CSS, então o valor é escrito direto
  // no elemento a cada mudança da velocidade, sem renderizar o React.
  useMotionValueEvent(velocidade, 'change', (v) => {
    borraoCharger.current?.setAttribute('stdDeviation', `${(v * v * 7).toFixed(2)} 0`)
    borraoDaytona.current?.setAttribute('stdDeviation', `${(v * v * 6).toFixed(2)} 0`)
  })

  // As luzes dos postes no chão, a cada ENTRE_POSTES px: o carro clareia quando passa embaixo de uma (cos² da posição
  // dele entre dois postes, elevado ao cubo para a luz ficar concentrada) e o reflexo dele no asfalto brilha junto.
  const brilhoEm = (distancia: number) => 0.8 + 0.4 * Math.cos((distancia / ENTRE_POSTES) * Math.PI) ** 6
  const brilhoCharger = useTransform(p, (v) => brilhoEm(cena(v).charger))
  const brilhoDaytona = useTransform(p, (v) => brilhoEm(cena(v).daytona))
  const filtroCharger = useMotionTemplate`url(#borrao-charger) brightness(${brilhoCharger})`
  const filtroDaytona = useMotionTemplate`url(#borrao-daytona) brightness(${brilhoDaytona})`
  const reflexoCharger = useTransform(brilhoCharger, [0.8, 1.2], [0.08, 0.26])
  const reflexoDaytona = useTransform(brilhoDaytona, [0.8, 1.2], [0.06, 0.2])

  /** O reflexo de um carro no asfalto: a mesma imagem de cabeça para baixo, logo abaixo do pneu, apagada e esfumada. */
  const reflexo = (src: string, opacidade: MotionValue<number>, rotacao?: MotionValue<number>) => (
    <m.div className="carro__reflexo" style={{ opacity: opacidade, ...(rotacao ? { rotate: rotacao } : {}) }}>
      <img src={src} alt="" />
    </m.div>
  )
  const nuvens = (
    <m.span className="arrancada__fumaca" style={{ opacity: fumaca }}>
      <i />
      <i />
      <i />
    </m.span>
  )

  return (
    <div className={`arrancada${reduzido ? ' arrancada--parada' : ''}`} ref={trilho} aria-hidden="true">
      <svg className="arrancada__filtros" width="0" height="0">
        <filter id="borrao-charger" x="-20%" width="140%">
          <feGaussianBlur ref={borraoCharger} stdDeviation="0 0" />
        </filter>
        <filter id="borrao-daytona" x="-20%" width="140%">
          <feGaussianBlur ref={borraoDaytona} stdDeviation="0 0" />
        </filter>
      </svg>
      <m.div className="arrancada__palco" style={{ y: tremeCamera }}>
        <m.div className="arrancada__pista" ref={pista} style={{ scale: afasta }}>
          {/* O chão em perspectiva (rotateX). Dentro dele, o "mundo" do chão anda para trás com a câmera: as luzes dos
              postes, as marcas, a linha de largada e a de chegada. */}
          <div className="arrancada__chao">
            <m.div className="arrancada__mundo-chao" style={{ x: xMundo }}>
              <span className="arrancada__luzes" />
              <span className="arrancada__largada" ref={largada} />
              <span className="arrancada__chegada" ref={chegada} style={{ '--chegada': `${PISTA}px` } as CSSProperties} />
            </m.div>
          </div>
          <m.span className="arrancada__vento" style={{ opacity: vento }} />

          {/* De pé, fora do chão: a árvore na largada e, na chegada, a bandeira quadriculada.
              A posição delas vem de acompanharLinhas. */}
          <div className="arvore" ref={arvore}>
            {luzes.map((o, i) => (
              <m.span
                key={i}
                className={`arvore__luz arvore__luz--${i === 0 ? 'vermelha' : 'amarela'}`}
                style={{ opacity: reduzido ? 0.12 : o }}
              />
            ))}
            <m.span className="arvore__luz arvore__luz--verde" style={{ opacity: reduzido ? 1 : verde }} />
          </div>
          <div className="chegada" ref={bandeira}>
            <m.span className="chegada__bandeira" style={{ opacity: bandeiraAcesa }} />
          </div>

          <m.div className="arrancada__faixa arrancada__faixa--longe" style={{ x: xDaytona, y: tremor }}>
            <span className="carro__sombra" />
            {reflexo(daytona, reflexoDaytona)}
            {nuvens}
            <m.div
              className="carro carro--daytona"
              style={{ '--imagem': `url(${daytona})`, filter: filtroDaytona } as unknown as CSSProperties}
            >
              <img src={daytona} alt="" width="900" height="241" />
              <Roda lado="tras" giro={giroTrasDaytona} />
              <Roda lado="frente" giro={giroFrenteDaytona} />
            </m.div>
          </m.div>

          <m.div className="arrancada__faixa arrancada__faixa--perto" style={{ x: xCharger, y: tremor }}>
            <m.span className="carro__sombra" style={{ opacity: sombraCharger, scaleX: sombraChargerLargura }} />
            <m.span className="carro__luz-no-chao" style={{ opacity: farol }} />
            {reflexo(charger, reflexoCharger, empinaReflexo)}
            {nuvens}
            <m.div
              className="carro carro--charger"
              style={{ '--imagem': `url(${charger})`, rotate: empina, filter: filtroCharger } as unknown as CSSProperties}
            >
              <m.span className="carro__farol" style={{ opacity: farol }} />
              <img src={charger} alt="" width="720" height="193" />
              <Roda lado="tras" giro={giroTrasCharger} />
              <Roda lado="frente" giro={giroFrenteCharger} />
            </m.div>
          </m.div>
          {/* As bordas escurecendo com a velocidade. */}
          <m.span className="arrancada__vinheta" style={{ opacity: vinheta }} />
        </m.div>
      </m.div>
    </div>
  )
}

/** A onda: o feito avisa os filhos (as palavras) com um atraso de 0,025 s entre um e o próximo. */
const onda: Variants = { oculto: {}, visivel: { transition: { staggerChildren: 0.025 } } }
/** Cada palavra nasce abaixo da linha (y: 110%) e sobe; a máscara dela (overflow: clip) esconde o que está abaixo. */
const palavra: Variants = {
  oculto: { y: '110%' },
  visivel: { y: '0%', transition: { duration: 0.55, ease: [0.2, 0.8, 0.2, 1] } },
}

/** Quebra um texto em palavras, marcando as que fazem parte de um número em destaque (como "83%" ou "2 horas"). */
function palavrasDe(texto: string) {
  const partes = texto.split(/(\d+\s?%|\d+\s(?:horas?|dias?|meses?))/)
  return partes.flatMap((p, i) =>
    p
      .split(' ')
      .filter(Boolean)
      .map((t) => ({ t, destaque: i % 2 === 1 })),
  )
}

/**
 * Um feito da Experiência, revelado em onda: quando ele entra na tela, cada palavra sobe de baixo da linha, uma logo
 * depois da outra, primeiro as do título e depois as do detalhe. É o mesmo efeito do título do Capítulo, palavra por
 * palavra. O leitor de tela lê o texto inteiro (aria-label), e não as palavras soltas.
 */
function FeitoRevelado({ texto, indice }: { texto: string; indice: number }) {
  const reduzido = useReducedMotion()
  // "Título: detalhe." vira o título em destaque e o detalhe mais apagado.
  const corte = texto.indexOf(': ')
  const titulo = corte > 0 ? texto.slice(0, corte) : ''
  const detalhe = corte > 0 ? texto.slice(corte + 2) : texto

  const emPalavras = (t: string, classe: string) =>
    palavrasDe(t).map((w, k) => (
      // O espaço fica FORA da máscara: dentro de um inline-block, o espaço do fim é descartado.
      <Fragment key={k}>
        <span className="palavra">
          <m.span className={w.destaque ? `${classe} numero-neon` : classe} variants={palavra}>
            {w.t}
          </m.span>
        </span>{' '}
      </Fragment>
    ))

  return (
    <m.li
      className="feito-onda"
      variants={onda}
      initial={reduzido ? false : 'oculto'}
      whileInView="visivel"
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      aria-label={texto}
    >
      <span className="marco__feito-indice">{doisDigitos(indice + 1)}</span>
      <span aria-hidden="true">
        {titulo && <strong className="marco__feito-titulo">{emPalavras(titulo, 'palavra__miolo')}</strong>}
        <span className="marco__feito-detalhe">{emPalavras(detalhe, 'palavra__miolo')}</span>
      </span>
    </m.li>
  )
}

export function Experiencia() {
  return (
    <Capitulo id="experiencia" numero="04" titulo="Experiência">
      <m.div className="trajetoria" variants={grupo}>
        {experiencias.map((m, i) => (
          <Fragment key={m.lugar}>
            {/* A arrancada é a divisória entre uma experiência e a próxima: uma faixa baixa, sem grudar na tela. */}
            {i > 0 && <Arrancada />}
            <MarcoExperiencia marco={m} />
          </Fragment>
        ))}
      </m.div>
    </Capitulo>
  )
}

// ---------- 05 · Projetos ----------

/** Uma barra de comparação: o valor de antes (cheio, cinza) e o de depois (neon), na mesma escala. A largura do depois
 *  cresce quando a barra entra na tela (whileInView), do zero até a proporção. */
function Comparacao(props: { titulo: string; antes: string; depois: string; proporcao: number }) {
  return (
    <div className="comparacao">
      <p className="rotulo">{props.titulo}</p>
      <div className="comparacao__linha">
        <span className="comparacao__nome">Acoplada</span>
        <span className="comparacao__barra comparacao__barra--antes" />
        <span className="comparacao__valor">{props.antes}</span>
      </div>
      <div className="comparacao__linha">
        <span className="comparacao__nome">Com Adapter</span>
        <span className="comparacao__trilho">
          <m.span
            className="comparacao__barra comparacao__barra--depois"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: props.proporcao }}
            viewport={{ once: true, amount: 0.8 }}
            transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1], delay: 0.2 }}
          />
        </span>
        <span className="comparacao__valor comparacao__valor--neon">{props.depois}</span>
      </div>
    </div>
  )
}

/** Um card de Projetos: um projeto (Hypi, AgroTrace) ou o artigo, todos na mesma forma. */
interface Projeto {
  nome: string
  rotulo: string
  resumo: string
  url?: string
  textoDoLink: string
  destaque?: { valor: string; legenda: string }
  feitos: string[]
  tecnologias: string[]
  /** Um bloco a mais, só do artigo: as barras de antes e depois. */
  extra?: ReactNode
}

const projetos: Projeto[] = [
  ...obras.map((o) => ({
    nome: o.nome,
    rotulo: `${o.tipo} · ${periodo(o)}${o.fim ? '' : ' · em produção'}`,
    resumo: o.resumo,
    url: o.url,
    textoDoLink: 'Visitar o site',
    destaque: o.destaque,
    feitos: o.feitos,
    tecnologias: o.tecnologias,
  })),
  {
    nome: 'Artigo publicado',
    rotulo: `Publicação · ${publicacao.veiculo}`,
    resumo: publicacao.titulo,
    url: publicacao.url,
    textoDoLink: 'Ler o artigo',
    destaque: { valor: '-75%', legenda: 'linhas alteradas fora do provedor ao trocar de IA' },
    feitos: [
      'O problema: provedores de IA descontinuam modelos e mudam formatos (um ciclo de migração estimado em 12 meses), e a aplicação que chama a API direto precisa ser alterada até nas regras de negócio.',
      'O protótipo: um resumidor de textos acadêmicos em Java 17 e Spring Boot, com API REST integrada ao Gemini e ao Groq, em duas versões de comportamento idêntico, uma acoplada e outra com Adapter e inversão e injeção de dependência.',
      'O experimento: as duas versões passaram pelas mesmas três mudanças (trocar de provedor, somar um segundo com escolha em tempo de execução e mudar o formato da API), conferidas por testes e um roteiro automatizado de requisições.',
      'O resultado, medido com tags e git diff, SLOC e CBO: fora do provedor as alterações caíram de 245 para 61 linhas, mas o total não diminuiu. O ganho está em concentrar a mudança no lugar certo, não em escrever menos.',
      'TCC em Engenharia de Software no iCEV, publicado na Revista Políticas Públicas & Cidades (Qualis B1), com o código e a medição abertos no GitHub para reproduzir.',
    ],
    tecnologias: ['Java', 'Spring Boot', 'Maven', 'Gemini API', 'Groq', 'Adapter', 'Strategy', 'SOLID', 'Testes automatizados', 'Git', 'GitHub'],
    extra: (
      <div className="publicacao__dados">
        <Comparacao titulo="Linhas alteradas fora do provedor" antes="245" depois="61" proporcao={61 / 245} />
        <Comparacao titulo="Acoplamento entre objetos (CBO)" antes="15–22" depois="5–8" proporcao={8 / 22} />
      </div>
    ),
  },
]

/** O conteúdo de um card de projeto: cabeça (rótulo, nome, resumo, link), destaque, feitos e ferramentas. */
function ConteudoDoProjeto({ projeto: p }: { projeto: Projeto }) {
  return (
    <>
      <div className="projeto__topo">
        <div className="projeto__cabeca">
          <p className="rotulo">
            {p.rotulo}
          </p>
          <h3 className="obra__nome">{p.nome}</h3>
          <p className="obra__resumo">{p.resumo}</p>
          {p.url && (
            <a className="obra__link" href={p.url} target="_blank" rel="noopener noreferrer">
              {p.textoDoLink} <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
        {p.destaque && (
          <div className="obra__destaque enquadrado">
            <span className="obra__numero">
              <Contador valor={p.destaque.valor} />
            </span>
            <span className="obra__legenda">{p.destaque.legenda}</span>
          </div>
        )}
      </div>
      <div className="projeto__corpo">
        <ol className="marco__feitos">
          {p.feitos.map((f, j) => (
            <li key={f}>
              <span className="marco__feito-indice">{doisDigitos(j + 1)}</span>
              <span>{f}</span>
            </li>
          ))}
        </ol>
        <div className="projeto__lado">
          {p.extra}
          <Tecnologias itens={p.tecnologias} />
        </div>
      </div>
    </>
  )
}

/**
 * O conteúdo de um projeto, com a fase de leitura do celular. No celular o card é mais alto que a tela: preso nela,
 * ele fica com a altura do espaço que sobra e recorta o conteúdo (overflow: hidden na pilha). Na fatia de rolagem do
 * projeto, o conteúdo fica parado no começo (12%), sobe o tanto que passa da caixa (excesso) e fica parado no fim
 * (12%), e só então o próximo entra. "meu" é o índice DESTE conteúdo: o que está saindo continua na posição final
 * dele durante a troca, em vez de pular para o topo. No desktop (ativo false) o y fica em 0.
 */
function ConteudoQueRola({
  progresso,
  total,
  meu,
  ativo,
  children,
}: {
  progresso: MotionValue<number>
  total: number
  meu: number
  ativo: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  // O excesso num MotionValue (e não em estado): o useTransform abaixo combina os dois e recalcula quando qualquer um
  // muda, sem a função ficar presa a um valor velho.
  const excesso = useMotionValue(0)
  useLayoutEffect(() => {
    const el = ref.current
    const caixa = el?.closest<HTMLElement>('.stack__card-pilha')
    if (!ativo || !el || !caixa) return
    const medir = () => excesso.set(Math.max(0, el.offsetHeight - caixa.clientHeight))
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    obs.observe(caixa)
    return () => obs.disconnect()
  }, [ativo, excesso])
  const y = useTransform([progresso, excesso], ([f, e]: number[]) => {
    if (!ativo) return 0
    const dentro = Math.min(1, Math.max(0, f * total - meu))
    const t = Math.min(1, Math.max(0, (dentro - 0.12) / 0.76))
    return -e * t
  })
  return (
    <m.div ref={ref} style={{ y }}>
      {children}
    </m.div>
  )
}

/** Um card fixo cujo conteúdo troca com a rolagem, como o da Stack: a fatia do progresso escolhe o projeto. */
function ProjetosDaRolagem({ progresso, leitura }: { progresso: MotionValue<number>; leitura: boolean }) {
  const [indice, setIndice] = useState(0)
  const total = projetos.length
  useMotionValueEvent(progresso, 'change', (f) => {
    const i = Math.min(total - 1, Math.max(0, Math.floor(f * total)))
    if (i !== indice) setIndice(i)
  })
  const dentro = useTransform(progresso, (f) => Math.min(1, Math.max(0, f * total - indice)))

  return (
    <m.div className="projetos" variants={item}>
      <MascoteMazda />
      <article className="projeto moldura-hud" style={{ '--moldura': `url(${moldura})` } as CSSProperties}>
        <div className="stack__card-pilha">
          <AnimatePresence initial={false}>
            <m.div
              key={indice}
              className="projeto__conteudo"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -24 }}
              transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <ConteudoQueRola progresso={progresso} total={total} meu={indice} ativo={leitura}>
                <ConteudoDoProjeto projeto={projetos[indice]} />
              </ConteudoQueRola>
            </m.div>
          </AnimatePresence>
        </div>
      </article>
      {/* A barra: um segmento por projeto, com o nome embaixo; o atual enche com a rolagem. */}
      <div className="projetos__barra" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} aria-hidden="true">
        {projetos.map((p, i) => (
          <span key={p.nome} className={`projetos__etapa${i === indice ? ' projetos__etapa--atual' : ''}`}>
            <span className="stack__segmento">
              {i < indice && <span className="stack__segmento-cheio" />}
              {i === indice && <m.span className="stack__segmento-cheio" style={{ scaleX: dentro }} />}
            </span>
            <span className="projetos__nome">{p.nome}</span>
          </span>
        ))}
      </div>
    </m.div>
  )
}

/** Se a tela é estreita (celular). useSyncExternalStore assina a media query: o React re-renderiza quando ela muda
 *  (girar o celular, redimensionar a janela), sem estado copiado à mão. */
function useTelaEstreita() {
  return useSyncExternalStore(
    (avisar) => {
      const m = matchMedia('(max-width: 760px)')
      m.addEventListener('change', avisar)
      return () => m.removeEventListener('change', avisar)
    },
    () => matchMedia('(max-width: 760px)').matches,
  )
}

export function Obras() {
  // Com movimento reduzido, nada de parada: os três cards, um embaixo do outro. No celular o card também troca com a
  // rolagem, como no desktop, e cada um tem a fase de leitura (ConteudoQueRola): por isso mais rolagem por projeto.
  const reduzido = useReducedMotion()
  const estreita = useTelaEstreita()
  if (reduzido) {
    return (
      <Capitulo id="projetos" numero="05" titulo="Projetos" escuro>
        <m.div className="projetos projetos--lista" variants={grupo}>
          {projetos.map((p) => (
            <m.article key={p.nome} className="projeto moldura-hud" style={{ '--moldura': `url(${moldura})` } as CSSProperties} variants={item}>
              <div className="projeto__conteudo">
                <ConteudoDoProjeto projeto={p} />
              </div>
            </m.article>
          ))}
        </m.div>
      </Capitulo>
    )
  }
  // Uma tela e meia por projeto: tempo para ler cada um antes de trocar.
  return (
    <Capitulo id="projetos" numero="05" titulo="Projetos" escuro etapas={projetos.length * (estreita ? 2.5 : 1.5)}>
      {(progresso) => <ProjetosDaRolagem progresso={progresso} leitura={estreita} />}
    </Capitulo>
  )
}

// ---------- 06 · Educação ----------

/** O circuito da trajetória, num quadro de 600 × 240: retas, um "S" no meio e curvas largas, fechando a volta. A
 *  largada (e a chegada) fica no meio da reta de baixo. */
const CIRCUITO =
  'M300 212 H492 Q560 212 560 150 V104 Q560 46 500 40 L392 30 Q344 26 322 64 L296 108 Q276 142 234 132 L128 104 Q62 88 48 146 Q40 208 112 212 Z'

/** Os marcos da trajetória, em ordem, e onde cada um fica na volta (fração do traçado, de 0 a 1). */
const MARCOS_DA_TRAJETORIA = [
  { em: 0.07, ano: '2023', titulo: 'Engenharia de Software', balao: () => balaoDaFormacao(0, 'Graduação') },
  { em: 0.25, ano: '2025', titulo: 'Cloud Developing', balao: () => balaoDaFormacao(3, 'Certificação') },
  { em: 0.43, ano: '2025', titulo: 'Generative AI', balao: () => balaoDaFormacao(2, 'Certificação') },
  { em: 0.63, ano: '2026', titulo: 'Cloud Security', balao: () => balaoDaFormacao(1, 'Certificação') },
  {
    em: 0.84,
    ano: '2026',
    titulo: 'Artigo Qualis B1',
    balao: (): Balao => ({ tipo: 'Publicação · Qualis B1', titulo: publicacao.titulo, detalhe: 'Artigo científico publicado', url: publicacao.url }),
  },
]

/** O que o balão de um marco mostra: o tipo (a faixa de cima), o título, uma linha de detalhe e, se houver, um link. */
type Balao = { tipo: string; titulo: string; detalhe: string; url?: string }

/** O balão de um item da formação (o curso ou uma certificação), lido dos dados do currículo. */
function balaoDaFormacao(indice: number, tipo: string): Balao {
  const f = formacao[indice]
  return { tipo: `${tipo} · ${f.lugar}`, titulo: f.papel, detalhe: periodo(f) }
}
/** Quanto tempo o carro leva para dar uma volta completa, em segundos. */
const TEMPO_DA_VOLTA = 7
/** O 3D da pista: a inclinação (como a câmera olhando de cima, na diagonal), a distância da câmera (perspective) e a
 *  velocidade do giro, em graus por segundo (12 = uma volta a cada 30 s). */
const INCLINACAO = 58
const DISTANCIA_DA_CAMERA = 1400
const GIRO_POR_SEGUNDO = 12
/** O centro do quadro do SVG (viewBox -20 -20 640 290), em volta do qual a pista gira. */
const CENTRO_DA_PISTA = { x: 300, y: 125 }
/** O holograma: quantas cópias do contorno empilhadas abaixo da pista (a espessura) e a distância entre elas, em px. */
const CAMADAS = 9
const ENTRE_CAMADAS = 4

/**
 * A trajetória de aprendizado como uma volta no circuito: cada marco (o curso, as certificações, o artigo) é um ponto
 * na pista, e o carro sai da largada e passa por todos, acendendo cada um quando chega nele. A posição do carro vem do
 * próprio traçado: getPointAtLength devolve o ponto do caminho a uma distância dada, e o carro é movido para lá a cada
 * passo da animação, sem renderizar o React. O rastro neon é o pathLength do mesmo caminho.
 */
function VoltaNaPista() {
  const caminho = useRef<SVGPathElement>(null)
  const carro = useRef<SVGGElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const visto = useInView(caixa, { once: true, amount: 0.6 })
  // Se a pista está na tela agora (com 100 px de folga): fora dela, o giro e o carro param, sem gastar CPU à toa.
  const naTela = useInView(caixa, { margin: '100px' })
  const reduzido = useReducedMotion()
  const progresso = useMotionValue(reduzido ? 1 : 0)
  const [pontos, setPontos] = useState<{ x: number; y: number }[]>([])
  // Quantos marcos o carro já passou: só muda 5 vezes na volta toda, então pode ser estado do React.
  const [passados, setPassados] = useState(reduzido ? MARCOS_DA_TRAJETORIA.length : 0)
  // O marco com o balão aberto (o mouse em cima do ponto ou da legenda dele); null = nenhum.
  const [aberto, setAberto] = useState<number | null>(null)
  // A mesma informação numa ref, para o loop de quadros ler sem depender do React.
  const abertoRef = useRef<number | null>(null)
  const abrir = (i: number | null) => {
    abertoRef.current = i
    setAberto(i)
  }
  // O balão fica aberto depois que o mouse sai: fecha ao abrir outro, ao clicar em qualquer lugar fora das legendas
  // (closest procura, do elemento clicado para cima, um ancestral com a classe) ou com Esc.
  useEffect(() => {
    if (aberto === null) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.volta__legenda')) abrir(null)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') abrir(null)
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  // O giro. O ângulo vive numa ref (não em estado: muda 60 vezes por segundo e não deve renderizar o React) e anda a
  // cada quadro, sempre (menos com menos movimento): o balão aberto acompanha o ponto dele enquanto a pista gira.
  const svg = useRef<SVGSVGElement>(null)
  const legendas = useRef<(HTMLSpanElement | null)[]>([])
  const angulo = useRef(-20)
  // As medidas da pista e do palco, guardadas aqui e atualizadas só quando o tamanho muda (ResizeObserver). Ler
  // clientWidth a cada quadro obrigaria o navegador a recalcular o layout da página 60 vezes por segundo.
  const medidas = useRef({ escala: 1, cx: 0, cy: 0 })
  useEffect(() => {
    const el = svg.current
    const palco = el?.parentElement?.parentElement
    if (!el || !palco) return
    const medir = () => {
      medidas.current = { escala: el.clientWidth / 640, cx: palco.clientWidth / 2, cy: palco.clientHeight / 2 }
    }
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    observador.observe(palco)
    return () => observador.disconnect()
  }, [])
  useAnimationFrame((_, delta) => {
    const el = svg.current
    if (!el || !naTela) return
    if (!reduzido) angulo.current = (angulo.current + (GIRO_POR_SEGUNDO * delta) / 1000) % 360
    // O giro vai no "mundo" (o pai da pista com as camadas e o chão), que mantém o 3D dos filhos (preserve-3d).
    const mundo = el.parentElement!
    mundo.style.transform = `rotateX(${INCLINACAO}deg) rotateZ(${angulo.current}deg)`

    // As legendas são HTML por cima da pista, sempre de pé. Para cada marco, faz a mesma conta que o navegador faz no
    // 3D: gira o ponto no plano (rotateZ), inclina (rotateX: o y encurta e vira profundidade z) e aplica a perspectiva
    // (o que está mais perto fica maior e mais afastado do centro).
    // A pista fica centrada no palco (display: grid; place-items: center), então o centro dela é o centro do palco.
    const { escala, cx, cy } = medidas.current
    const a = (angulo.current * Math.PI) / 180
    const t = (INCLINACAO * Math.PI) / 180
    pontos.forEach((pt, i) => {
      const legenda = legendas.current[i]
      if (!legenda) return
      const dx = (pt.x - CENTRO_DA_PISTA.x) * escala
      const dy = (pt.y - CENTRO_DA_PISTA.y) * escala
      const x = dx * Math.cos(a) - dy * Math.sin(a)
      const y = dx * Math.sin(a) + dy * Math.cos(a)
      const z = y * Math.sin(t)
      const perto = DISTANCIA_DA_CAMERA / (DISTANCIA_DA_CAMERA - z)
      legenda.style.transform = `translate(${cx + x * perto}px, ${cy + y * Math.cos(t) * perto}px) translate(-50%, -100%)`
      // O que está no fundo fica mais apagado, e o da frente passa por cima.
      // (o marco com o balão aberto fica inteiro, para o balão não sair apagado).
      const fundo = 0.45 + 0.55 * Math.min(1, Math.max(0, (z / escala + 140) / 280))
      legenda.style.opacity = String(i === abertoRef.current ? 1 : fundo)
      // O marco com o balão aberto fica por cima de todos (o balão não pode ficar atrás de outra legenda).
      legenda.style.zIndex = String(i === abertoRef.current ? 2500 : Math.round(z + 1000))
    })
  })

  const posicionar = (f: number) => {
    const p = caminho.current
    if (!p || !carro.current) return
    const ponto = p.getPointAtLength(f * p.getTotalLength())
    carro.current.setAttribute('transform', `translate(${ponto.x} ${ponto.y})`)
  }
  useMotionValueEvent(progresso, 'change', (f) => {
    posicionar(f)
    const n = MARCOS_DA_TRAJETORIA.filter((m) => f >= m.em).length
    if (n !== passados) setPassados(n)
  })

  useEffect(() => {
    const p = caminho.current
    if (!p) return
    const total = p.getTotalLength()
    setPontos(MARCOS_DA_TRAJETORIA.map((m) => {
      const ponto = p.getPointAtLength(m.em * total)
      return { x: ponto.x, y: ponto.y }
    }))
    posicionar(progresso.get())
    // Roda uma vez, ao montar: o traçado não muda.
  }, [progresso])

  useEffect(() => {
    if (!visto || reduzido) return
    // A volta em loop: de 0 a 1 (a largada até a chegada) e recomeça do zero, para sempre. repeatType 'loop' volta ao
    // começo (e não de ré, como 'reverse'); o easeInOut dá a arrancada e a chegada mais suaves a cada volta.
    const controle = animate(progresso, [0, 1], {
      duration: TEMPO_DA_VOLTA,
      ease: 'easeInOut',
      repeat: Infinity,
      repeatType: 'loop',
      repeatDelay: 0.6,
      delay: 0.2,
    })
    controleDaVolta.current = controle
    return () => controle.stop()
  }, [visto, reduzido, progresso])
  // Fora da tela, a volta pausa onde está; de volta à tela, continua dali.
  const controleDaVolta = useRef<{ pause: () => void; play: () => void } | null>(null)
  useEffect(() => {
    if (naTela) controleDaVolta.current?.play()
    else controleDaVolta.current?.pause()
  }, [naTela])

  return (
    <div className="volta" ref={caixa}>
      <div className="volta__palco">
      <span className="volta__varredura" aria-hidden="true" />
      <div className="volta__mundo">
      {/* O chão: uma grade que some nas bordas, bem abaixo da pista, como a base de um projetor de holograma. */}
      <span className="volta__chao" aria-hidden="true" />
      {/* A espessura: cópias do contorno empilhadas para baixo (translateZ), cada vez mais apagadas. */}
      {Array.from({ length: CAMADAS }, (_, i) => (
        <svg
          key={i}
          className="volta__camada"
          viewBox="-20 -20 640 290"
          aria-hidden="true"
          style={{ transform: `translateZ(${-(i + 1) * ENTRE_CAMADAS}px)`, opacity: 0.5 * (1 - i / CAMADAS) }}
        >
          <path d={CIRCUITO} />
        </svg>
      ))}
      <svg className="volta__pista" ref={svg} viewBox="-20 -20 640 290" role="img" aria-label="Trajetória de aprendizado">
        {/* O brilho furta-cor do holograma: um degradê que corre ao longo do traçado. */}
        <defs>
          <linearGradient id="holograma" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--neon)" />
            <stop offset="45%" stopColor="#c8f1ff" />
            <stop offset="70%" stopColor="var(--neon-forte)" />
            <stop offset="100%" stopColor="#a98bff" />
            <animateTransform attributeName="gradientTransform" type="rotate" from="0 0.5 0.5" to="360 0.5 0.5" dur="8s" repeatCount="indefinite" />
          </linearGradient>
        </defs>
        <path className="volta__asfalto" d={CIRCUITO} />
        <path className="volta__faixa" d={CIRCUITO} ref={caminho} />
        <m.path className="volta__rastro" d={CIRCUITO} style={{ pathLength: progresso }} />
        <g className="volta__chegada" transform="translate(300 212)">
          {[0, 1, 2, 3].map((l) =>
            [0, 1].map((c) => (
              <rect key={`${l}-${c}`} x={c * 5 - 5} y={l * 5 - 10} width="5" height="5" fill={(l + c) % 2 ? 'var(--preto)' : 'var(--tinta)'} />
            )),
          )}
        </g>
        {/* Os marcos: só o ponto na pista; a legenda é HTML, por cima (logo abaixo). */}
        {pontos.map((pt, i) => (
          <g
            key={MARCOS_DA_TRAJETORIA[i].titulo}
            className={`volta__marca${i < passados ? ' volta__marca--acesa' : ''}`}
            transform={`translate(${pt.x} ${pt.y})`}
          >
            <circle r="6" />
          </g>
        ))}
        <g ref={carro} className="volta__carro">
          <circle r="11" className="volta__halo" />
          <circle r="5" />
        </g>
      </svg>
      </div>
      {MARCOS_DA_TRAJETORIA.map((m, i) => (
        <span
          key={m.titulo}
          ref={(el) => {
            legendas.current[i] = el
          }}
          className={`volta__legenda${i < passados ? ' volta__legenda--acesa' : ''}${i === aberto ? ' volta__legenda--aberta' : ''}`}
          onPointerEnter={() => abrir(i)}
          // No toque o pointerenter já abre; o clique garante, e o teclado (Tab + Enter) também abre.
          onClick={() => abrir(i)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              abrir(i)
            }
          }}
          role="button"
          tabIndex={0}
          aria-expanded={i === aberto}
        >
          {/* O balão: nasce do ponto, crescendo de baixo para cima, e some ao tirar o mouse. */}
          <AnimatePresence>
            {i === aberto && <BalaoDoMarco balao={m.balao()} />}
          </AnimatePresence>
          <span className="volta__ano">{m.ano}</span>
          <span className="volta__titulo">{m.titulo}</span>
          {/* A área do ponto, logo abaixo da legenda: é onde o ponto da pista aparece na tela. */}
          <span className="volta__alvo" aria-hidden="true" />
        </span>
      ))}
      </div>
    </div>
  )
}

/**
 * O balão de um marco da trajetória: um cartão holográfico acima da legenda, com o tipo, o título e o detalhe. Entra
 * crescendo a partir de baixo (scale com a origem embaixo, onde está o ponto) e sai do mesmo jeito.
 */
function BalaoDoMarco({ balao }: { balao: Balao }) {
  return (
    <m.span
      className="balao"
      role="tooltip"
      initial={{ opacity: 0, scale: 0.85, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 6 }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <span className="balao__tipo">{balao.tipo}</span>
      <strong className="balao__titulo">{balao.titulo}</strong>
      <span className="balao__detalhe">{balao.detalhe}</span>
      {balao.url && (
        <a className="balao__link" href={balao.url} target="_blank" rel="noreferrer">
          Ler o artigo ↗
        </a>
      )}
    </m.span>
  )
}

export function Formacao() {
  const [graduacao, ...certificados] = formacao
  return (
    <Capitulo id="educacao" numero="06" titulo="Educação">
      <m.div className="educacao" variants={grupo}>
        <m.article className="graduacao" variants={item}>
          <Regua indice="01" titulo="Trajetória" extra={graduacao.cidade} />
          <VoltaNaPista />
          {/* A formação por escrito, sempre visível: quem passa os olhos lê o curso e as certificações sem precisar
              passar o mouse na pista (e no celular, onde não existe hover). A pista é o efeito; esta lista é a fonte. */}
          <ul className="formacoes">
            <li className="formacao">
              <span className="formacao__tipo">Graduação</span>
              <strong className="formacao__nome">{graduacao.papel}</strong>
              <span className="formacao__detalhe">{graduacao.lugar}</span>
            </li>
            {certificados.map((c) => (
              <li key={c.papel} className="formacao">
                {/* "AWS" num selo de contorno fino: discreto, mas é a primeira coisa que o olho pega na coluna. */}
                <span className="formacao__tipo">
                  Certificação <span className="formacao__selo">AWS</span>
                </span>
                <strong className="formacao__nome">{c.papel}</strong>
                <span className="formacao__detalhe">
                  {c.lugar} · {periodo(c)}
                </span>
              </li>
            ))}
          </ul>
        </m.article>

      </m.div>
    </Capitulo>
  )
}

// ---------- 07 · Contato ----------

/**
 * Os créditos finais: o contato entra como o fim de um filme. Cada linha sobe devagar e aparece, uma depois da outra
 * (staggerChildren), quando "rolar" vira true (o fim do vídeo). As variantes "parado" e "subindo" são os dois estados.
 */
const creditos = {
  parado: {},
  subindo: { transition: { staggerChildren: 0.14, delayChildren: 0.1 } },
}
const linhaDeCredito = {
  parado: { opacity: 0, y: 28 },
  subindo: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const } },
}

/** Quantos quadros tem o vídeo da chegada (8 s a 24 quadros por segundo). */
const QUADROS_DA_CHEGADA = 192

/**
 * Contato: a chegada da corrida. A seção para na tela por 4 telas de rolagem (Capitulo com etapas) e, dentro dela, a
 * rolagem conduz um vídeo quadro a quadro, como na Abertura:
 *   0 → 0,08     a cena sai do preto (o véu), emendando com o fundo preto da Educação, sem corte;
 *   0,05 → 0,8   o vídeo: o Skyline e o Supra na estrada escura, o Skyline cruza a chegada e eu desço do carro;
 *   0,78 → 0,9   no último quadro (eu ao lado do carro, à direita), o contato entra na metade escura da esquerda:
 *                os créditos finais sobem, linha por linha.
 */
export function Contato() {
  const whatsapp = `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(contato.mensagemWhatsapp)}`
  const [copiado, setCopiado] = useState(false)
  // No celular o vídeo já ocupa a tela toda e os créditos são curtos: 3 telas de rolagem bastam (4 no resto). As
  // frações do progresso (0,05, 0,8...) não mudam: elas são relativas, e o percurso inteiro só fica mais curto.
  const [celular] = useState(() => window.matchMedia('(max-width: 860px)').matches)

  // navigator.clipboard.writeText copia para a área de transferência (só funciona em HTTPS ou localhost). O aviso
  // "copiado" some sozinho depois de 2 s.
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(contato.email)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.location.href = `mailto:${contato.email}`
    }
  }

  const canais = [
    { nome: 'WhatsApp', valor: contato.telefone, href: whatsapp, externo: true },
    { nome: 'Email', valor: contato.email, href: `mailto:${contato.email}` },
    { nome: 'LinkedIn', valor: 'carlos-murilo-dev', href: contato.linkedin, externo: true },
    { nome: 'GitHub', valor: 'CmuriloDev', href: contato.github, externo: true },
  ]

  return (
    <Capitulo id="contato" numero="07" titulo="Contato" escuro etapas={celular ? 3 : 4}>
      {(progresso) => (
        <ChegadaEmVideo progresso={progresso}>
          {(acender) => (
            <m.div className="contato creditos" variants={creditos} initial="parado" animate={acender ? 'subindo' : 'parado'}>
              <m.p className="creditos__abertura" variants={linhaDeCredito}>
                Fim do percurso
              </m.p>
              <m.p className="creditos__titulo" variants={linhaDeCredito}>
                Vamos construir algo juntos?
              </m.p>

              {/* As ações: links simples, com o sublinhado que cresce no hover. O WhatsApp é a principal (em neon). */}
              <m.div className="creditos__acoes" variants={linhaDeCredito}>
                <a className="creditos__acao creditos__acao--principal" href={whatsapp} target="_blank" rel="noopener noreferrer">
                  Chamar no WhatsApp <span aria-hidden="true">↗</span>
                </a>
                {/* O mesmo PDF dos atalhos da Abertura (em public/; BASE_URL é o prefixo do site). */}
                <a className="creditos__acao" href={`${import.meta.env.BASE_URL}curriculo-carlos-murilo.pdf`} download>
                  Baixar currículo <span aria-hidden="true">↓</span>
                </a>
                <button type="button" className="creditos__acao" onClick={copiar}>
                  {copiado ? 'Email copiado ✓' : 'Copiar email'}
                </button>
                {/* O aviso para o leitor de tela: o texto do botão muda, mas um botão não é anunciado ao mudar. */}
                <span className="so-leitor" aria-live="polite">
                  {copiado ? 'Email copiado para a área de transferência' : ''}
                </span>
              </m.div>

              {/* Os canais como a lista de créditos de um filme: a função à esquerda, pontilhado, o nome à direita. */}
              <ul className="creditos__lista">
                {canais.map((c) => (
                  <m.li key={c.nome} variants={linhaDeCredito}>
                    <a
                      className="creditos__linha"
                      href={c.href}
                      {...(c.externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    >
                      <span className="creditos__funcao">{c.nome}</span>
                      <span className="creditos__pontos" aria-hidden="true" />
                      <span className="creditos__nome">{c.valor}</span>
                    </a>
                  </m.li>
                ))}
              </ul>
            </m.div>
          )}
        </ChegadaEmVideo>
      )}
    </Capitulo>
  )
}

/**
 * O vídeo da chegada atrás do contato. Recebe o progresso da parada (0 a 1) e entrega aos filhos se o contato já
 * deve aparecer (os créditos só sobem quando o vídeo termina, e não antes, escondidos).
 */
function ChegadaEmVideo({
  progresso,
  children,
}: {
  progresso: MotionValue<number>
  children: (acender: boolean) => ReactNode
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const palco = useRef<HTMLDivElement>(null)
  const reduzido = useReducedMotion()
  // Começa a baixar os quadros quando a seção está a uma tela e meia de distância.
  const perto = useInView(palco, { once: true, margin: '150% 0px' })
  // Qual versão baixar, decidida uma vez. No layout de celular (até 860 px, o mesmo corte do CSS), o vídeo fica numa
  // caixa estreita e só a faixa em volta de mim aparece: a versão "retrato" é essa faixa (900 px de largura, recortada
  // do vídeo original, centrada em mim e na frente do carro), com a mesma altura e nitidez, e ~40% menos bytes. No
  // resto, o vídeo inteiro, com o corte centrado em 0,68 da largura (eu e a frente do carro).
  const [fonte] = useState(() =>
    window.matchMedia('(max-width: 860px)').matches
      ? { pasta: 'contato/quadros-retrato', foco: 0.5 }
      : { pasta: escolherResolucao('contato'), foco: 0.68 },
  )
  const mostrar = useQuadros(canvasRef, { pasta: () => fonte.pasta, total: QUADROS_DA_CHEGADA, foco: fonte.foco, ativo: perto })

  const INICIO = 0.05
  const FIM = 0.8
  // Como na Abertura: o vídeo segue uma mola em cima da rolagem. Numa rolada rápida, ele "corre atrás" passando pelos
  // quadros do meio, em vez de teleportar. Quem pediu menos movimento vê o quadro final direto.
  const pVideo = useSpring(progresso, { stiffness: 45, damping: 22, mass: 1 })
  useMotionValueEvent(pVideo, 'change', (v) => mostrar(reduzido ? 1 : (v - INICIO) / (FIM - INICIO)))
  useEffect(() => {
    mostrar(reduzido ? 1 : 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perto])

  const veu = useTransform(progresso, [0, 0.08], [1, 0])
  const contatoOpacidade = useTransform(progresso, [0.78, 0.9], [reduzido ? 1 : 0, 1])
  const contatoY = useTransform(progresso, [0.78, 0.9], [reduzido ? 0 : 24, 0])
  // Antes de aparecer, o contato não recebe cliques (um link invisível não pode continuar clicável).
  const cliques = useTransform(progresso, (v) => (v < 0.8 && !reduzido ? 'none' : 'auto'))
  const [acender, setAcender] = useState(false)
  // fim: o vídeo terminou e os créditos estão na tela. Diferente de acender (que acontece uma vez só), fim volta a
  // false se a pessoa rolar para trás: no celular, é ele que abre e fecha o espaço dos créditos embaixo do vídeo.
  const [fim, setFim] = useState(false)
  useMotionValueEvent(progresso, 'change', (v) => {
    if (v > 0.82 && !acender) setAcender(true)
    if (v > 0.78 !== fim) setFim(v > 0.78)
  })

  return (
    <div className={`chegada-video${fim || reduzido ? ' chegada-video--fim' : ''}`} ref={palco}>
      <div className="chegada-video__cena" aria-hidden="true">
        <canvas ref={canvasRef} className="chegada-video__canvas" />
        {/* Grão de filme por cima, como na Abertura, e a sombra que escurece a esquerda para o texto ler bem. */}
        <div className="abertura__grao" />
        <span className="chegada-video__sombra" />
        <m.span className="chegada-video__veu" style={{ opacity: veu }} />
      </div>
      <m.div
        className="chegada-video__conteudo"
        style={{ opacity: contatoOpacidade, y: contatoY, pointerEvents: cliques }}
      >
        {children(acender || !!reduzido)}
      </m.div>
    </div>
  )
}
