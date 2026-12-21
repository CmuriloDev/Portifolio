import { useEffect, useRef, type ReactNode } from 'react'
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'motion/react'
import { contato, experiencias, formacao, obras, publicacao, sobre, stack, type Marco } from '../dados/curriculo'
import './capitulos.css'

/**
 * Os Capítulos 2 a 7 da Narrativa: Sobre, Stack, Experiência, Projetos, Educação e Contato.
 *
 * Quem anima aqui é o Motion (ver ADR 0001: interface, entradas e microinterações são dele). Nenhum elemento destes
 * Capítulos é tocado por laço rAF próprio, então não há disputa pelo transform.
 */

// ---------- Variants: "estados com nome" que o Motion anima ----------
// Um variant é um objeto { nomeDoEstado: valores }. O pai diz "vá para 'visivel'" e todos os filhos motion que
// conhecem esse nome vão junto. staggerChildren atrasa cada filho um pouco mais que o anterior: o efeito cascata.

const grupo: Variants = {
  oculto: {},
  visivel: { transition: { staggerChildren: 0.09, delayChildren: 0.15 } },
}

const item: Variants = {
  oculto: { opacity: 0, y: 40 },
  visivel: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } },
}

/** Cada letra do título nasce abaixo da linha (y: 110%) e sobe; o overflow: hidden do pai esconde o que está abaixo. */
const letras: Variants = { oculto: {}, visivel: { transition: { staggerChildren: 0.035 } } }
const letra: Variants = {
  oculto: { y: '110%' },
  visivel: { y: '0%', transition: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] } },
}

// ---------- Peças comuns ----------

/**
 * A casca de todo Capítulo:
 *  - whileInView="visivel": quando 20% da seção aparece, o Motion leva os filhos ao estado 'visivel' (uma vez só);
 *  - o número gigante ao fundo anda com o scroll (parallax): useScroll mede o progresso da seção passando pela tela
 *    (0 = entrando por baixo, 1 = saindo por cima) e useTransform converte esse progresso em deslocamento.
 */
function Capitulo(props: { id: string; numero: string; titulo: string; escuro?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const yFundo = useTransform(scrollYProgress, [0, 1], ['-25%', '25%'])

  return (
    <motion.section
      ref={ref}
      id={props.id}
      className={`capitulo${props.escuro ? ' capitulo--escuro' : ''}`}
      // A volta e o nome deste Capítulo, para o Painel da corrida ler sem precisar conhecer a lista de Capítulos.
      data-volta={Number(props.numero)}
      data-titulo={props.titulo}
      initial="oculto"
      whileInView="visivel"
      viewport={{ once: true, amount: 0.2 }}
    >
      <motion.span className="capitulo__fundo" style={{ y: yFundo }} aria-hidden="true">
        {props.numero}
      </motion.span>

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
      {props.children}
    </motion.section>
  )
}

/**
 * Contador: anima o número de 0 até o valor quando entra na tela ("600+" conta 0 → 600 e mantém o "+").
 * animate(de, para, { onUpdate }) é o Motion animando um número solto, não um elemento: a cada quadro ele nos entrega
 * o valor e nós escrevemos o texto. Valores sem número (ex.: "NDVI") aparecem como estão.
 */
function Contador({ valor }: { valor: string }) {
  const ref = useRef<HTMLElement>(null)
  const naTela = useInView(ref, { once: true, amount: 0.6 })
  const reduzido = useReducedMotion()
  const partes = /^(-?)(\d+)(.*)$/.exec(valor)

  useEffect(() => {
    const el = ref.current
    if (!el || !partes || !naTela || reduzido) return
    const [, sinal, numero, sufixo] = partes
    const controle = animate(0, Number(numero), {
      duration: 1.6,
      ease: 'easeOut',
      onUpdate: (v) => (el.textContent = `${sinal}${Math.round(v)}${sufixo}`),
    })
    return () => controle.stop()
  }, [naTela, reduzido]) // eslint-disable-line react-hooks/exhaustive-deps

  // Antes de animar, mostra 0 (com sinal e sufixo); com movimento reduzido, já mostra o valor final.
  const inicial = partes && !reduzido ? `${partes[1]}0${partes[3]}` : valor
  return <strong ref={ref}>{inicial}</strong>
}

function Etiquetas({ itens }: { itens: string[] }) {
  return (
    <ul className="etiquetas">
      {itens.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  )
}

const periodo = (m: { inicio: string; fim?: string }) => `${m.inicio} – ${m.fim ?? 'Presente'}`

// ---------- Capítulos ----------

export function Sobre() {
  return (
    <Capitulo id="sobre" numero="02" titulo="Sobre">
      <div className="sobre">
        <motion.div variants={grupo}>
          <motion.p className="sobre__frase" variants={item}>
            {sobre.titulo}
          </motion.p>
          {sobre.texto.map((p) => (
            <motion.p key={p} className="sobre__texto" variants={item}>
              {p}
            </motion.p>
          ))}
        </motion.div>
        <motion.ul className="numeros" variants={grupo}>
          {sobre.numeros.map((n) => (
            <motion.li key={n.legenda} className="numeros__item" variants={item}>
              <Contador valor={n.valor} />
              <span>{n.legenda}</span>
            </motion.li>
          ))}
        </motion.ul>
      </div>
    </Capitulo>
  )
}

/** Todas as tecnologias numa fita só, para o letreiro. */
const todasTecnologias = stack.flatMap((g) => g.itens)

export function Stack() {
  return (
    <Capitulo id="stack" numero="03" titulo="Stack" escuro>
      {/* O letreiro: a lista aparece duas vezes seguidas e anda de 0 a -50%. Em -50% a segunda cópia está
          exatamente onde a primeira começou, então o recomeço do loop é invisível (o mesmo truque da grade). */}
      <div className="letreiro" aria-hidden="true">
        <motion.div
          className="letreiro__fita"
          animate={{ x: ['0%', '-50%'] }}
          transition={{ duration: 40, ease: 'linear', repeat: Infinity }}
        >
          {[...todasTecnologias, ...todasTecnologias].map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </motion.div>
      </div>

      <motion.div className="stack" variants={grupo}>
        {stack.map((g) => (
          <motion.div key={g.grupo} className="stack__grupo" variants={item}>
            <h3>{g.grupo}</h3>
            <ul>
              {g.itens.map((t) => (
                // whileHover: enquanto o mouse está em cima, o Motion leva a etiqueta a esses valores; com mola
                // (type: 'spring') ela "quica" um pouco em vez de só crescer.
                <motion.li key={t} whileHover={{ scale: 1.1, rotate: -2 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
                  {t}
                </motion.li>
              ))}
            </ul>
          </motion.div>
        ))}
      </motion.div>
    </Capitulo>
  )
}

function CartaoMarco({ marco }: { marco: Marco }) {
  return (
    <motion.article className="marco" variants={item}>
      <div className="marco__lado">
        <span className="marco__periodo">{periodo(marco)}</span>
        {!marco.fim && <span className="marco__agora">● em andamento</span>}
        {marco.cidade && <span>{marco.cidade}</span>}
      </div>
      <div>
        <h3 className="marco__lugar">{marco.lugar}</h3>
        <p className="marco__papel">{marco.papel}</p>
        {marco.feitos.length > 0 && (
          <ul className="marco__feitos">
            {marco.feitos.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
        {marco.tecnologias && <Etiquetas itens={marco.tecnologias} />}
      </div>
    </motion.article>
  )
}

export function Experiencia() {
  return (
    <Capitulo id="experiencia" numero="04" titulo="Experiência">
      <motion.div className="trajetoria" variants={grupo}>
        {experiencias.map((m) => (
          <CartaoMarco key={m.lugar} marco={m} />
        ))}
      </motion.div>
    </Capitulo>
  )
}

export function Obras() {
  return (
    <Capitulo id="projetos" numero="05" titulo="Projetos" escuro>
      <motion.div className="obras" variants={grupo}>
        {obras.map((o) => (
          <motion.article
            key={o.nome}
            className="obra"
            variants={item}
            whileHover={{ y: -8 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <span className="obra__periodo">{periodo(o)}</span>
            <h3 className="obra__nome">{o.nome}</h3>
            <p className="obra__resumo">{o.resumo}</p>
            {o.destaque && (
              <p className="obra__destaque">
                <Contador valor={o.destaque.valor} /> {o.destaque.legenda}
              </p>
            )}
            <ul className="marco__feitos">
              {o.feitos.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <Etiquetas itens={o.tecnologias} />
            {o.url && (
              <a className="obra__link" href={o.url} target="_blank" rel="noopener noreferrer">
                Visitar ↗
              </a>
            )}
          </motion.article>
        ))}

        <motion.article className="obra publicacao" variants={item}>
          <span className="publicacao__rotulo">Publicação · {publicacao.veiculo}</span>
          <h3>{publicacao.titulo}</h3>
          <p>{publicacao.resumo}</p>
          <p className="obra__destaque">
            <Contador valor="-75%" /> linhas alteradas ao trocar de provedor
          </p>
        </motion.article>
      </motion.div>
    </Capitulo>
  )
}

export function Formacao() {
  return (
    <Capitulo id="educacao" numero="06" titulo="Educação">
      <motion.div className="trajetoria" variants={grupo}>
        {formacao.map((m) => (
          <CartaoMarco key={m.papel} marco={m} />
        ))}
      </motion.div>
    </Capitulo>
  )
}

export function Contato() {
  const whatsapp = `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(contato.mensagemWhatsapp)}`

  return (
    <Capitulo id="contato" numero="07" titulo="Contato" escuro>
      <motion.div className="contato" variants={grupo}>
        {/* O fim da corrida: o letreiro de resultado, com uma faixa quadriculada em pixel art (CSS). */}
        <motion.p className="contato__resultado" variants={item}>
          Corrida concluída
        </motion.p>

        <motion.p className="contato__chamada" variants={item}>
          Vamos construir algo juntos?
        </motion.p>

        {/* Os contatos como o menu de um jogo: a seta ▶ marca a opção em que o mouse ou o teclado está. Sem ninguém
            no menu, ela fica na primeira opção, como a opção pré-selecionada de um menu de jogo (CSS). */}
        <motion.ul className="contato__menu" variants={item}>
          <li>
            <a className="contato__opcao" href={whatsapp} target="_blank" rel="noopener noreferrer">
              <strong>WhatsApp</strong>
              <span>Chamar agora ↗</span>
            </a>
          </li>
          <li>
            <a className="contato__opcao" href={`mailto:${contato.email}`}>
              <strong>Email</strong>
              <span>{contato.email}</span>
            </a>
          </li>
          <li>
            <a className="contato__opcao" href={`tel:+${contato.whatsapp}`}>
              <strong>Telefone</strong>
              <span>{contato.telefone}</span>
            </a>
          </li>
          <li>
            <a className="contato__opcao" href={contato.linkedin} target="_blank" rel="noopener noreferrer">
              <strong>LinkedIn</strong>
              <span>Abrir perfil ↗</span>
            </a>
          </li>
          <li>
            <a className="contato__opcao" href={contato.github} target="_blank" rel="noopener noreferrer">
              <strong>GitHub</strong>
              <span>Ver código ↗</span>
            </a>
          </li>
        </motion.ul>
      </motion.div>
    </Capitulo>
  )
}
