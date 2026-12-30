import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'
import rosto from '../../photos/abertura-rosto.webp'
import Capacete from './capacete'
import Construindo from './construindo'
import Atalhos from './atalhos'
import { escolherResolucao, useQuadros } from './quadros'
import './abertura.css'

/** Quantos quadros o vídeo tem (001.webp a 240.webp, em public/abertura/quadros e quadros-720). */
const QUADROS = 240

/** O parallax: a cena (vídeo + retrato) inclina em 3D na direção do ponteiro (o centro quase não sai do lugar, só
 *  as bordas se movem) e os textos andam um pouco a favor dele, como se estivessem mais perto. INCLINACAO é o giro
 *  máximo, em graus, com o ponteiro na borda; PARALLAX_TEXTOS, o deslocamento dos textos, em px. A cena é ampliada
 *  (ZOOM_DA_CENA) porque, ao girar, o lado que recua encolhe e mostraria a borda. */
const INCLINACAO = { x: 1.5, y: 2 }
const PARALLAX_TEXTOS = { x: 6, y: 4 }
const ZOOM_DA_CENA = 1.06
/** A mola do parallax: a cena "atrasa" e se acomoda, em vez de seguir o ponteiro travada. */
const MOLA_PARALLAX = { stiffness: 120, damping: 20, mass: 0.6 }
/** Mola do vídeo. stiffness = força que puxa o quadro para o alvo; damping = freio (sem ele, o vídeo passaria do
 *  ponto e voltaria); mass = inércia. Mais stiffness: menos atraso, mais quadros pulados numa rolada rápida. */
const MOLA_DO_VIDEO = { stiffness: 45, damping: 22, mass: 1 }

/** Até que fração do trilho o vídeo corre. Daí até o fim, o véu escurece a tela até o preto do Sobre. */
const FIM_DO_VIDEO = 0.85

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * O mesmo padrão "trilho + palco" da Curva: a <section> é um trilho alto (o espaço de rolagem) e o palco fica grudado
 * na tela (position: sticky) enquanto o trilho passa. O progresso do trilho (de 0 a 1, scroll REAL, sem mola: o
 * vídeo é layout, tem de andar junto com a página) escolhe o que aparece.
 *
 * Camadas do palco, de trás para a frente:
 *   0. o vídeo: um <canvas> onde desenhamos um quadro por vez. Pular para um instante exato de um <video> engasga
 *      (o navegador só pula com precisão para os quadros-chave); com uma imagem por quadro, o scroll manda;
 *   1. o retrato parado: a foto do rosto e, por cima, o Capacete (o esqueleto em neon e o rastro líquido que revela
 *      a foto do capacete, alinhada pixel a pixel com a do rosto). Somem nos primeiros 4% do scroll, e o vídeo (que
 *      começa nesse mesmo quadro) assume;
 *   2. o véu: preto, aparece no fim, para a passagem ao Sobre não ter corte;
 *   3. os textos (nome, cargo, atalhos, o card do Hypi), que saem de cena no começo da rolagem.
 */
export default function Abertura() {
  const trilhoRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Os quadros do vídeo só começam a baixar quando a página termina de carregar (o evento load): até lá, a banda fica
  // para o que a primeira tela precisa (o retrato, as fontes, o JS). Ninguém vê o vídeo antes de rolar.
  const [carregada, setCarregada] = useState(() => document.readyState === 'complete')
  useEffect(() => {
    if (carregada) return
    const pronto = () => setCarregada(true)
    window.addEventListener('load', pronto, { once: true })
    return () => window.removeEventListener('load', pronto)
  }, [carregada])
  const mostrar = useQuadros(canvasRef, { pasta: () => escolherResolucao('abertura'), total: QUADROS, ativo: carregada })

  // offset ['start start', 'end end']: 0 quando o topo do trilho encosta no topo da tela, 1 quando o pé do trilho
  // encosta no pé da tela (o momento em que o palco desgruda).
  const { scrollYProgress: p } = useScroll({ target: trilhoRef, offset: ['start start', 'end end'] })
  const retratoOpacidade = useTransform(p, [0, 0.04], [1, 0])
  // O capacete sai antes do rosto: com os dois sumindo juntos, um capacete meio transparente ficaria por cima do rosto,
  // como um fantasma. Ele some no primeiro 1% da rolagem, e o vídeo (que começa com o rosto) assume.
  const capaceteOpacidade = useTransform(p, [0, 0.01], [1, 0])
  const textosOpacidade = useTransform(p, [0, 0.12], [1, 0])
  const textosCliques = useTransform(p, (v) => (v < 0.12 ? 'auto' : 'none'))
  const veuOpacidade = useTransform(p, [FIM_DO_VIDEO - 0.1, 1], [0, 1])

  // O parallax. mx e my são a posição do ponteiro de -1 (borda esquerda/topo) a 1 (direita/pé), escrita direto em
  // MotionValues (sem estado do React: nada renderiza a cada movimento). A mola suaviza; daí saem os deslocamentos.
  const reduzido = useReducedMotion()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, MOLA_PARALLAX)
  const sy = useSpring(my, MOLA_PARALLAX)
  // Inclinação: rotateY gira em volta do eixo vertical (o lado do ponteiro "vem para a frente"); rotateX em volta do
  // horizontal (sinal invertido: ponteiro em cima, o topo vem para a frente).
  const cenaGiroY = useTransform(sx, (v) => v * INCLINACAO.y)
  const cenaGiroX = useTransform(sy, (v) => -v * INCLINACAO.x)
  const textosX = useTransform(sx, (v) => v * PARALLAX_TEXTOS.x)
  const textosY = useTransform(sy, (v) => v * PARALLAX_TEXTOS.y)

  /** Só o mouse move a cena: no toque não há hover, e o dedo serve para revelar o capacete e rolar. */
  function moverParallax(e: PointerEvent<HTMLDivElement>) {
    if (reduzido || e.pointerType !== 'mouse') return
    const caixa = e.currentTarget.getBoundingClientRect()
    mx.set(((e.clientX - caixa.left) / caixa.width) * 2 - 1)
    my.set(((e.clientY - caixa.top) / caixa.height) * 2 - 1)
  }
  function soltarParallax() {
    mx.set(0)
    my.set(0)
  }

  // A cada mudança do progresso: converte em índice de quadro e desenha, se mudou. useMotionValueEvent escuta o
  // MotionValue sem renderizar o componente.
  //
  // O vídeo não segue o scroll cru, e sim uma mola em cima dele (pVideo). Numa rolada rápida o scroll salta do quadro
  // 10 ao 150 de uma vez; a mola faz o quadro exibido "correr atrás" do alvo passando pelos quadros do meio, como um
  // vídeo acelerado, em vez de teleportar. O scroll em si continua livre: só o vídeo se atrasa um pouco.
  // Quem pediu menos movimento recebe o scroll direto, sem a perseguição.
  const pVideo = useSpring(p, MOLA_DO_VIDEO)
  useMotionValueEvent(pVideo, 'change', (v) => { if (!reduzido) mostrar(v / FIM_DO_VIDEO) })
  useMotionValueEvent(p, 'change', (v) => { if (reduzido) mostrar(v / FIM_DO_VIDEO) })

  return (
    <section ref={trilhoRef} className="abertura" id="abertura">
      <div className="abertura__palco" onPointerMove={moverParallax} onPointerLeave={soltarParallax}>
        {/* A cena: o vídeo e o retrato andam JUNTOS no parallax. Se só o retrato andasse, na passagem para o vídeo
            (que começa no mesmo quadro) os dois estariam deslocados e apareceria uma imagem dupla. */}
        <motion.div className="abertura__cena" style={{ rotateX: cenaGiroX, rotateY: cenaGiroY, scale: ZOOM_DA_CENA }}>
          <canvas ref={canvasRef} className="abertura__video" aria-hidden="true" />

          <motion.div className="abertura__retrato" style={{ opacity: retratoOpacidade }}>
            <img className="abertura__foto" src={rosto} alt="Carlos Murilo dirigindo um carro à noite, iluminado por neon azul" />
            {/* Por cima do rosto: o esqueleto do capacete e o rastro que o revela (veja capacete.tsx). */}
            <Capacete opacidade={capaceteOpacidade} />
          </motion.div>

          {/* Grão de filme por cima do vídeo e do retrato: devolve textura à pele lisa do vídeo gerado por IA.
              Fica no navegador (e não gravado nos quadros) porque ruído não comprime: nos arquivos, 16 MB virariam 150 MB. */}
          <div className="abertura__grao" aria-hidden="true" />
        </motion.div>

        <motion.div className="abertura__veu" style={{ opacity: veuOpacidade }} aria-hidden="true" />

        <motion.div className="abertura__textos" style={{ opacity: textosOpacidade, x: textosX, y: textosY, '--cliques': textosCliques } as never}>
          <header className="abertura__topo">
            <h1 className="abertura__nome">Carlos Murilo</h1>
            <p className="abertura__apresentacao">Desenvolvedor Full-Stack e AI Engineer</p>
            {/* Os atalhos de contato, logo abaixo de quem eu sou: "quem é → onde achar" num bloco só. */}
            <Atalhos />
          </header>

          <Construindo />

          <span className="abertura__rolar" aria-hidden="true">
            {'// role para começar '}
            <span className="abertura__seta">↓</span>
          </span>
        </motion.div>
      </div>
    </section>
  )
}
