import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import {
  animate,
  AnimatePresence,
  motion,
  useInView,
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
import molduraGaragem from '../../photos/garagem-moldura.webp'
import portaoGaragem from '../../photos/garagem-portao.webp'
import type { CSSProperties } from 'react'
import { lugares, usaFerramenta } from '../dados/uso'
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
  const { scrollYProgress: progresso } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const conteudo = typeof props.children === 'function' ? props.children(progresso) : props.children

  return (
    <motion.section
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
      <motion.span className="capitulo__fundo" style={{ y: yFundo }} aria-hidden="true">
        {props.numero}
      </motion.span>

      {/* Com etapas, cabeçalho e conteúdo ficam dentro do palco, a parte que gruda na tela. */}
      <Palco ativo={!!props.etapas}>
      <header className="capitulo__cabeca">
        <motion.span className="capitulo__numero" variants={item}>
          {props.numero}
        </motion.span>
        {/* aria-label lê o título inteiro; as letras soltas ficam escondidas do leitor de tela. */}
        <motion.h2 className="capitulo__titulo" variants={letras} aria-label={props.titulo}>
          {[...props.titulo].map((c, i) => (
            <span key={i} className="capitulo__letra-caixa" aria-hidden="true">
              <motion.span className="capitulo__letra" variants={letra}>
                {c}
              </motion.span>
            </span>
          ))}
        </motion.h2>
      </header>
      {conteudo}
      </Palco>
    </motion.section>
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
      <motion.div className="stack" variants={grupo}>
        <motion.div className="stack__palco" variants={item}>
          {etapa ? (
            <CarrosselDaStack etapa={etapa} foco={foco} setFoco={setFoco} />
          ) : (
            <div className="stack__lista">
              {stack.map((g, i) => (
                <CardDoGrupo key={g.grupo} indice={i} foco={foco} setFoco={setFoco} />
              ))}
            </div>
          )}
        </motion.div>
        <div className="stack__lateral">
          <PainelOndeUsei foco={foco} />
        </div>
      </motion.div>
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
  const giroBruto = useTransform(etapa, (f) => -f * ABERTURA_DO_CARROSSEL * (total - 1))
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
        <motion.div className="carrossel__eixo" style={{ rotateY: giro }}>
          {stack.map((g, i) => (
            <CardDoCarrossel key={g.chave} indice={i} giro={giro} deFrente={i === frente} foco={foco} setFoco={setFoco} />
          ))}
        </motion.div>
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
    <motion.article
      className="stack__card carrossel__card moldura-hud"
      style={{ ...({ '--moldura': `url(${moldura})`, '--angulo': `${angulo}deg` } as CSSProperties), opacity }}
      aria-hidden={!deFrente}
      inert={!deFrente}
    >
      <div className="stack__card-texto">
        <ConteudoDoGrupo indice={indice} foco={foco} setFoco={setFoco} />
      </div>
    </motion.article>
  )
}

/**
 * O mascote: um Charger 1970 (photos/charger-mascote.webp) estacionado em cima do painel. Em loop (como um GIF),
 * ele faz um burnout, arranca até o fim do painel, freia na beira e volta de ré, envergonhado, com as rodas girando.
 * Decorativo: o leitor de tela não o vê. A fumaça fica fora do carro (não vai junto quando ele arranca), e cada roda
 * é um círculo que mostra o próprio aro recortado da mesma imagem (background), para girar sozinha.
 */
/**
 * O Charger estacionado na borda de cima do card de Projetos. Ele começa logo depois de onde termina o título do
 * Capítulo ("Projetos"), anda até o fim do card e volta de ré (o roteiro em CSS: @keyframes mascote). A pista é um
 * container (container-type): 100cqw é a largura do card, e --recuo-borda (medido aqui) é onde o carro larga.
 */
function MascoteCharger() {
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
      <div className="stack__mascote" style={{ '--imagem': `url(${charger})` } as CSSProperties}>
        <img src={charger} alt="" width="720" height="193" />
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
    <motion.aside className="stack__painel" variants={item} aria-live="polite">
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
    </motion.aside>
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
        {digitos ? <motion.span>{texto}</motion.span> : null}
        {sufixo}
      </strong>
      <span>{legenda}</span>
    </div>
  )
}

/** A bandeira quadriculada da experiência atual: um tabuleiro 4 × 3 em SVG que tremula (skew animado no CSS). */
function BandeiraQuadriculada() {
  const casas = []
  for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) if ((l + c) % 2 === 0) casas.push({ x: c * 6, y: l * 6 })
  return (
    <svg className="bandeira" viewBox="0 0 24 18" aria-hidden="true">
      <rect width="24" height="18" fill="var(--tinta)" />
      {casas.map((q) => (
        <rect key={`${q.x}-${q.y}`} x={q.x} y={q.y} width="6" height="6" fill="var(--preto)" />
      ))}
    </svg>
  )
}

/**
 * O box de uma experiência: a experiência inteira fica dentro dele, atrás de um portão de enrolar. Quando o box se
 * enquadra na tela, ele gruda (sticky) e o portão sobe com a rolagem; o vão (overflow: clip) esconde a parte que já
 * entrou na viga. Depois o box solta e a página segue.
 */
function Garagem({ indice, children }: { indice: number; children: ReactNode }) {
  const trilho = useRef<HTMLDivElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  // Onde o box gruda (o top do sticky, em px): o progresso do portão começa exatamente aí.
  const [grudaEm, setGrudaEm] = useState(0)

  // O box precisa caber INTEIRO na tela para "enquadrar" e parar. Em telas baixas (notebook) ele é mais alto que a
  // tela; então medimos a altura natural dele e encolhemos tudo por igual (scale) até caber em 92% da altura, e o
  // centralizamos na vertical (top do sticky). O scale não muda o espaço que o box ocupa no layout, então a margem
  // de baixo negativa devolve a sobra, para não ficar um buraco embaixo dele.
  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const ajustar = () => {
      const tela = window.innerHeight
      // O scale encolhe o box por igual, inclusive na largura. Para ele continuar com a largura toda, o box fica mais
      // largo por dentro na mesma proporção (largura = 100% / escala): encolhido, volta a ocupar 100%. Só que, mais
      // largo, o texto quebra menos e o box fica mais baixo, o que pede menos encolhimento; então repetimos a conta
      // algumas vezes até ela assentar.
      let escala = 1
      let alto = false
      for (let i = 0; i < 5; i++) {
        el.style.setProperty('--escala', String(escala))
        const necessaria = Math.min(1, (tela * 0.9) / el.offsetHeight)
        // Se precisasse encolher demais (celular: a experiência fica muito alta numa tela estreita), o texto ficaria
        // ilegível. Aí o box não encolhe nem gruda (data-alto), e o portão abre enquanto ele rola normalmente.
        alto = necessaria < 0.6
        if (alto) {
          escala = 1
          break
        }
        escala = necessaria
      }
      el.toggleAttribute('data-alto', alto)
      el.style.setProperty('--escala', String(escala))
      const altura = el.offsetHeight
      const topo = alto ? 0 : Math.max(0, (tela - altura * escala) / 2)
      el.style.top = `${topo}px`
      setGrudaEm(Math.round(topo))
      el.style.marginBottom = `${altura * (escala - 1)}px`
    }
    ajustar()
    // Observa o trilho (a largura disponível), e não o box: o box muda de tamanho pelas nossas próprias contas.
    const observador = new ResizeObserver(ajustar)
    if (el.parentElement) observador.observe(el.parentElement)
    window.addEventListener('resize', ajustar)
    return () => {
      observador.disconnect()
      window.removeEventListener('resize', ajustar)
    }
  }, [])

  // O box gruda centralizado na tela (sticky) e fica parado enquanto o leitor rola uma tela inteira (o espaço extra
  // embaixo do trilho). O progresso mede só esse tempo parado: 0 quando o box se enquadra e gruda, 1 quando vai soltar.
  // O box gruda quando o topo do trilho chega no top do sticky (grudaEm); o trecho parado dura uma tela (100svh).
  const { scrollYProgress: p } = useScroll({
    target: trilho,
    offset: [`start ${grudaEm}px`, `start ${grudaEm - window.innerHeight}px`],
  })
  // O portão espera um instante fechado, sobe, e fica aberto um pouco antes de o box soltar.
  const portaoY = useTransform(p, [0.08, 0.8], ['0%', '-100%'])
  const luzInterna = useTransform(p, [0.08, 0.6], [0.1, 1])
  const fresta = useTransform(p, [0.06, 0.12, 0.75, 0.8], [0, 1, 1, 0])
  const dica = useTransform(p, [0.04, 0.12], [1, 0])

  return (
    <div className="garagem-trilho" ref={trilho}>
      {/* A moldura é a foto da garagem (fachada, colunas e calçada) em border-image: as bordas da foto viram as bordas
          do box, e o vão do meio estica até a altura da experiência. */}
      <div
        className="garagem"
        ref={caixa}
        style={{ '--moldura-garagem': `url(${molduraGaragem})`, '--portao-garagem': `url(${portaoGaragem})` } as CSSProperties}
      >
        <span className="garagem__letreiro">Box {doisDigitos(indice + 1)}</span>
        <div className="garagem__vao">
          <motion.span className="garagem__luz" style={{ opacity: luzInterna }} aria-hidden="true" />
          <div className="garagem__interior">{children}</div>
          {/* O trilho do portão cobre o vão inteiro; o portão (a foto do portão) sobe dentro dele. */}
          <div className="portao-trilho" aria-hidden="true">
            <motion.div className="portao" style={{ y: portaoY }}>
              <motion.span className="portao__dica" style={{ opacity: dica }}>
                Role para abrir o box
              </motion.span>
              <motion.span className="portao__fresta" style={{ opacity: fresta }} />
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  )
}

function MarcoExperiencia({ marco, indice }: { marco: Marco; indice: number }) {
  const atual = !marco.fim
  // Com menos movimento não há box: a experiência aparece direto.
  const reduzido = useReducedMotion()

  // Duas colunas: à esquerda a história (empresa, cargo, resumo e os feitos); à direita a ficha técnica (os números e
  // as ferramentas), como a coluna de dados ao lado de uma reportagem.
  const conteudo = (
    <div className="marco__grade">
      <div className="marco__corpo">
        <p className="rotulo marco__cabeca">
          {marco.cidade}
          {atual && (
            <span className="marco__agora">
              <BandeiraQuadriculada /> Na pista
            </span>
          )}
        </p>
        <h3 className="marco__lugar">{marco.lugar}</h3>
        <p className="marco__papel">{marco.papel}</p>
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
  )

  return (
    <motion.article className={`marco${atual ? ' marco--atual' : ''}`} variants={item}>
      {reduzido ? conteudo : <Garagem indice={indice}>{conteudo}</Garagem>}
    </motion.article>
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
          <motion.span className={w.destaque ? `${classe} numero-neon` : classe} variants={palavra}>
            {w.t}
          </motion.span>
        </span>{' '}
      </Fragment>
    ))

  return (
    <motion.li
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
    </motion.li>
  )
}

export function Experiencia() {
  return (
    <Capitulo id="experiencia" numero="04" titulo="Experiência">
      <motion.div className="trajetoria" variants={grupo}>
        {experiencias.map((m, i) => (
          <MarcoExperiencia key={m.lugar} marco={m} indice={i} />
        ))}
      </motion.div>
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
          <motion.span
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

/** Um card fixo cujo conteúdo troca com a rolagem, como o da Stack: a fatia do progresso escolhe o projeto. */
function ProjetosDaRolagem({ progresso }: { progresso: MotionValue<number> }) {
  const [indice, setIndice] = useState(0)
  const total = projetos.length
  useMotionValueEvent(progresso, 'change', (f) => {
    const i = Math.min(total - 1, Math.max(0, Math.floor(f * total)))
    if (i !== indice) setIndice(i)
  })
  const dentro = useTransform(progresso, (f) => Math.min(1, Math.max(0, f * total - indice)))

  return (
    <motion.div className="projetos" variants={item}>
      <MascoteCharger />
      <article className="projeto moldura-hud" style={{ '--moldura': `url(${moldura})` } as CSSProperties}>
        <div className="stack__card-pilha">
          <AnimatePresence initial={false}>
            <motion.div
              key={indice}
              className="projeto__conteudo"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -24 }}
              transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <ConteudoDoProjeto projeto={projetos[indice]} />
            </motion.div>
          </AnimatePresence>
        </div>
      </article>
      {/* A barra: um segmento por projeto, com o nome embaixo; o atual enche com a rolagem. */}
      <div className="projetos__barra" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} aria-hidden="true">
        {projetos.map((p, i) => (
          <span key={p.nome} className={`projetos__etapa${i === indice ? ' projetos__etapa--atual' : ''}`}>
            <span className="stack__segmento">
              {i < indice && <span className="stack__segmento-cheio" />}
              {i === indice && <motion.span className="stack__segmento-cheio" style={{ scaleX: dentro }} />}
            </span>
            <span className="projetos__nome">{p.nome}</span>
          </span>
        ))}
      </div>
    </motion.div>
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
  // Com movimento reduzido ou no celular, nada de parada: os três cards, um embaixo do outro. No celular, um card
  // detalhado é mais alto que a tela; grudado, metade dele ficaria escondida.
  const reduzido = useReducedMotion()
  const estreita = useTelaEstreita()
  if (reduzido || estreita) {
    return (
      <Capitulo id="projetos" numero="05" titulo="Projetos" escuro>
        <motion.div className="projetos projetos--lista" variants={grupo}>
          {projetos.map((p) => (
            <motion.article key={p.nome} className="projeto moldura-hud" style={{ '--moldura': `url(${moldura})` } as CSSProperties} variants={item}>
              <div className="projeto__conteudo">
                <ConteudoDoProjeto projeto={p} />
              </div>
            </motion.article>
          ))}
        </motion.div>
      </Capitulo>
    )
  }
  // Uma tela e meia por projeto: tempo para ler cada um antes de trocar.
  return (
    <Capitulo id="projetos" numero="05" titulo="Projetos" escuro etapas={projetos.length * 1.5}>
      {(progresso) => <ProjetosDaRolagem progresso={progresso} />}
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
  { em: 0.07, ano: '2023', titulo: 'Engenharia de Software' },
  { em: 0.25, ano: '2025', titulo: 'Cloud Developing' },
  { em: 0.43, ano: '2025', titulo: 'Generative AI' },
  { em: 0.63, ano: '2026', titulo: 'Cloud Security' },
  { em: 0.84, ano: '2026', titulo: 'Artigo Qualis B1' },
]
/** Até onde o carro anda: um pouco depois do último marco. */
const FIM_DA_TRAJETORIA = 0.9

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
  const reduzido = useReducedMotion()
  const progresso = useMotionValue(reduzido ? FIM_DA_TRAJETORIA : 0)
  const [pontos, setPontos] = useState<{ x: number; y: number }[]>([])
  // Quantos marcos o carro já passou: só muda 5 vezes na volta toda, então pode ser estado do React.
  const [passados, setPassados] = useState(reduzido ? MARCOS_DA_TRAJETORIA.length : 0)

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
    const controle = animate(progresso, FIM_DA_TRAJETORIA, { duration: 3.2, ease: [0.45, 0, 0.25, 1], delay: 0.2 })
    return () => controle.stop()
  }, [visto, reduzido, progresso])

  return (
    <div className="volta" ref={caixa}>
      <svg className="volta__pista" viewBox="-20 -20 640 290" role="img" aria-label="Trajetória de aprendizado">
        <path className="volta__asfalto" d={CIRCUITO} />
        <path className="volta__faixa" d={CIRCUITO} ref={caminho} />
        <motion.path className="volta__rastro" d={CIRCUITO} style={{ pathLength: progresso }} />
        <g className="volta__chegada" transform="translate(300 212)">
          {[0, 1, 2, 3].map((l) =>
            [0, 1].map((c) => (
              <rect key={`${l}-${c}`} x={c * 5 - 5} y={l * 5 - 10} width="5" height="5" fill={(l + c) % 2 ? 'var(--preto)' : 'var(--tinta)'} />
            )),
          )}
        </g>
        {/* Os marcos: um ponto na pista e a legenda (ano e título), acima do ponto, ou abaixo na reta de baixo. */}
        {pontos.map((pt, i) => {
          const m = MARCOS_DA_TRAJETORIA[i]
          // Nas laterais do circuito, a legenda vai para o lado de dentro (senão ficaria em cima da pista); na reta de
          // baixo, abaixo do ponto; no resto, acima.
          const lado = pt.x > 520 ? 'end' : pt.x < 80 ? 'start' : null
          const embaixo = pt.y > 160
          const x = lado === 'end' ? -18 : lado === 'start' ? 18 : 0
          const [yAno, yTitulo] = lado ? [-4, 12] : embaixo ? [30, 45] : [-30, -15]
          return (
            <g key={m.titulo} className={`volta__marca${i < passados ? ' volta__marca--acesa' : ''}`} transform={`translate(${pt.x} ${pt.y})`}>
              <circle r="5" />
              <text className="volta__ano" x={x} y={yAno} textAnchor={lado ?? 'middle'}>
                {m.ano}
              </text>
              <text className="volta__titulo" x={x} y={yTitulo} textAnchor={lado ?? 'middle'}>
                {m.titulo}
              </text>
            </g>
          )
        })}
        <g ref={carro} className="volta__carro">
          <circle r="11" className="volta__halo" />
          <circle r="5" />
        </g>
      </svg>
      {/* No celular a pista fica pequena demais para as legendas: elas viram esta lista, que acende junto. */}
      <ol className="volta__lista" aria-hidden="true">
        {MARCOS_DA_TRAJETORIA.map((m, i) => (
          <li key={m.titulo} className={i < passados ? 'volta__item--aceso' : undefined}>
            <span>{m.ano}</span> {m.titulo}
          </li>
        ))}
      </ol>
    </div>
  )
}

/**
 * Uma certificação como licença de piloto: a faixa da emissora, o número, o curso, quem é o titular e a validade, com
 * um selo. Entra girando de lado (rotateY), uma depois da outra, como cartões sendo virados na mesa.
 */
function Licenca({ cert, numero }: { cert: Marco; numero: number }) {
  return (
    <motion.li
      className="licenca"
      variants={{
        oculto: { opacity: 0, rotateY: -35, y: 20 },
        visivel: { opacity: 1, rotateY: 0, y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } },
      }}
    >
      <div className="licenca__faixa">
        <span>Licença de piloto</span>
        <span>Nº {doisDigitos(numero)}</span>
      </div>
      <div className="licenca__corpo">
        <div className="licenca__dados">
          <span className="licenca__emissor">{cert.lugar}</span>
          <strong className="licenca__curso">{cert.papel}</strong>
          <dl className="licenca__campos">
            <div>
              <dt>Titular</dt>
              <dd>Carlos Murilo</dd>
            </div>
            <div>
              <dt>Período</dt>
              <dd>{periodo(cert)}</dd>
            </div>
          </dl>
        </div>
        <span className="licenca__selo" aria-hidden="true">
          AWS
        </span>
      </div>
    </motion.li>
  )
}

export function Formacao() {
  const [graduacao, ...certificados] = formacao
  const reduzido = useReducedMotion()
  return (
    <Capitulo id="educacao" numero="06" titulo="Educação">
      <motion.div className="educacao" variants={grupo}>
        <motion.article className="graduacao" variants={item}>
          <Regua indice="01" titulo="Trajetória" extra={graduacao.cidade} />
          <div className="graduacao__grade">
            <div className="graduacao__texto">
              <h3 className="graduacao__lugar">{graduacao.lugar}</h3>
              <p className="graduacao__curso">{graduacao.papel}</p>
              <p className="graduacao__percentual">
                <strong>{doisDigitos(MARCOS_DA_TRAJETORIA.length)}</strong> marcos na trajetória, do código à publicação
              </p>
            </div>
            <VoltaNaPista />
          </div>
        </motion.article>

        <motion.article className="certificados" variants={item}>
          <Regua indice="02" titulo="Certificações" extra={`${doisDigitos(certificados.length)} licenças`} />
          <motion.ul
            className="licencas"
            variants={{ oculto: {}, visivel: { transition: { staggerChildren: 0.15 } } }}
            initial={reduzido ? false : 'oculto'}
            whileInView="visivel"
            viewport={{ once: true, amount: 0.3 }}
          >
            {certificados.map((c, i) => (
              <Licenca key={c.papel} cert={c} numero={i + 1} />
            ))}
          </motion.ul>
        </motion.article>
      </motion.div>
    </Capitulo>
  )
}

// ---------- 07 · Contato ----------

export function Contato() {
  const whatsapp = `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(contato.mensagemWhatsapp)}`
  const [copiado, setCopiado] = useState(false)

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
    <Capitulo id="contato" numero="07" titulo="Contato" escuro>
      <motion.div className="contato" variants={grupo}>
        <div className="contato__chamada-bloco">
          {/* O fim do percurso: um rótulo de telemetria, com uma linha quadriculada fina (CSS). */}
          <motion.p className="contato__resultado" variants={item}>
            Fim do percurso
          </motion.p>
          <motion.p className="contato__chamada" variants={item}>
            Vamos construir algo juntos?
          </motion.p>
          <motion.div className="contato__acoes" variants={item}>
            <a className="botao botao--cheio" href={whatsapp} target="_blank" rel="noopener noreferrer">
              Chamar no WhatsApp <span aria-hidden="true">↗</span>
            </a>
            {/* O mesmo PDF dos atalhos da Abertura (em public/; BASE_URL é o prefixo do site). */}
            <a className="botao" href={`${import.meta.env.BASE_URL}curriculo-carlos-murilo.pdf`} download>
              Baixar currículo
            </a>
            <button type="button" className="botao" onClick={copiar}>
              {copiado ? 'Email copiado' : 'Copiar email'}
            </button>
            {/* O aviso para o leitor de tela: o texto do botão muda, mas um botão não é anunciado ao mudar. */}
            <span className="so-leitor" aria-live="polite">
              {copiado ? 'Email copiado para a área de transferência' : ''}
            </span>
          </motion.div>
        </div>

        <motion.ul className="ficha contato__canais" variants={item}>
          {canais.map((c) => (
            <li key={c.nome}>
              <a
                className="ficha__linha contato__canal"
                href={c.href}
                {...(c.externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                <span className="ficha__rotulo">{c.nome}</span>
                <span className="ficha__valor">
                  {c.valor} <span aria-hidden="true">{c.externo ? '↗' : '→'}</span>
                </span>
              </a>
            </li>
          ))}
        </motion.ul>
      </motion.div>
    </Capitulo>
  )
}
