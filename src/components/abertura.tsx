import { useEffect, useRef, type PointerEvent } from 'react'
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
import './abertura.css'

/** Quantos quadros o vídeo tem (001.webp a 240.webp) e a URL de cada um (i começa em 0), na pasta escolhida. */
const QUADROS = 240
const urlDoQuadro = (pasta: string, i: number) => `/abertura/${pasta}/${String(i + 1).padStart(3, '0')}.webp`

/** Qual versão do vídeo baixar: 1080p (quadros, ≈ 16 MB) ou 720p (quadros-720, ≈ 8,3 MB). A 720p vai para quem
 *  pediu economia de dados ou está numa rede lenta, e para telas que não precisam de mais de 720 pixels de altura
 *  (com o "cover", a altura necessária é a da tela ou, numa tela muito larga, largura × 9/16). Num celular em pé, a
 *  1080p já é ampliada (a tela pede ≈ 1700 px de altura): a 720p ficaria borrada, então ela não vai por tamanho.
 *  navigator.connection é a Network Information API: existe no Chrome e no Android, não no Safari nem no Firefox
 *  (aí vale só o tamanho da tela). */
function escolherPasta() {
  const conexao = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const economia = conexao?.saveData === true || ['slow-2g', '2g', '3g'].includes(conexao?.effectiveType ?? '')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const alturaNecessaria = Math.max(window.innerHeight, (window.innerWidth * 9) / 16) * dpr
  return economia || alturaNecessaria <= 760 ? 'quadros-720' : 'quadros'
}

/** A ordem de download: primeiro um quadro a cada 8, depois os que faltam a cada 4, a cada 2 e o resto. Em poucos
 *  segundos o vídeo inteiro já funciona "picotado" e vai ficando liso, em vez de a primeira metade estar perfeita e
 *  a segunda vazia. */
function ordemDeCarga() {
  const ordem: number[] = []
  for (const passo of [8, 4, 2, 1]) {
    for (let i = 0; i < QUADROS; i += passo) if (!ordem.includes(i)) ordem.push(i)
  }
  return ordem
}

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
  // Os quadros carregados e o índice que o scroll pede agora. Refs, e não estado: mudam a cada quadro de rolagem e
  // só o canvas precisa saber; com useState, o React renderizaria o componente inteiro a cada pixel rolado.
  const quadros = useRef<HTMLImageElement[]>([])
  const alvo = useRef(0)
  // O quadro que está de fato no canvas agora (pode não ser o alvo, se o alvo ainda não chegou). -1 = nenhum.
  const mostrado = useRef(-1)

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

  /** Se o quadro i já chegou: complete diz que o download acabou, naturalWidth > 0 que ele não falhou. */
  function pronto(i: number) {
    const img = quadros.current[i]
    return !!img && img.complete && img.naturalWidth > 0
  }

  /** O quadro carregado mais próximo de i: procura em volta, um passo para cada lado de cada vez. Rolar antes de o
   *  download acabar mostra um quadro vizinho (o vídeo "picota") em vez de uma tela vazia. -1 se nenhum chegou. */
  function maisProximo(i: number) {
    for (let d = 0; d < QUADROS; d++) {
      if (i - d >= 0 && pronto(i - d)) return i - d
      if (i + d < QUADROS && pronto(i + d)) return i + d
    }
    return -1
  }

  /** Desenha o quadro i (ou o vizinho carregado mais próximo) "cobrindo" o canvas, como o object-fit: cover das
   *  fotos: escala pelo lado que falta e centraliza. Assim o rosto (no centro do vídeo) fica no centro em qualquer
   *  proporção de tela. */
  function desenhar(pedido: number) {
    const canvas = canvasRef.current
    const i = maisProximo(pedido)
    const img = quadros.current[i]
    if (!canvas || !img) return
    mostrado.current = i
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const escala = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight)
    const w = img.naturalWidth * escala
    const h = img.naturalHeight * escala
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  }

  // A cada mudança do progresso: converte em índice de quadro e desenha, se mudou. useMotionValueEvent escuta o
  // MotionValue sem renderizar o componente.
  //
  // O vídeo não segue o scroll cru, e sim uma mola em cima dele (pVideo). Numa rolada rápida o scroll salta do quadro
  // 10 ao 150 de uma vez; a mola faz o quadro exibido "correr atrás" do alvo passando pelos quadros do meio, como um
  // vídeo acelerado, em vez de teleportar. O scroll em si continua livre: só o vídeo se atrasa um pouco.
  // Quem pediu menos movimento recebe o scroll direto, sem a perseguição.
  const pVideo = useSpring(p, MOLA_DO_VIDEO)
  const quadroDe = (v: number) => {
    const i = Math.round(Math.min(1, Math.max(0, v / FIM_DO_VIDEO)) * (QUADROS - 1))
    if (i === alvo.current) return
    alvo.current = i
    desenhar(i)
  }
  useMotionValueEvent(pVideo, 'change', (v) => { if (!reduzido) quadroDe(v) })
  useMotionValueEvent(p, 'change', (v) => { if (reduzido) quadroDe(v) })

  // Pré-carrega todos os quadros, na ordem de ordemDeCarga. new Image() baixa a imagem sem pô-la na página. Quando um
  // quadro chega e ele está mais perto do que o scroll pede do que o que está no canvas, redesenha: a imagem vai
  // "afinando" sozinha enquanto o download continua.
  useEffect(() => {
    const pasta = escolherPasta()
    const lista: HTMLImageElement[] = new Array(QUADROS)
    quadros.current = lista
    for (const i of ordemDeCarga()) {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        const pedido = alvo.current
        if (mostrado.current === -1 || Math.abs(i - pedido) < Math.abs(mostrado.current - pedido)) desenhar(pedido)
      }
      img.src = urlDoQuadro(pasta, i)
      lista[i] = img
    }
  }, [])

  // O canvas tem dois tamanhos: o da caixa (CSS) e o da imagem (width/height, em pixels de verdade). Sem igualar os
  // dois, a imagem fica esticada ou borrada. devicePixelRatio é quantos pixels físicos há por pixel CSS (2 numa tela
  // retina). Toda vez que o tamanho muda, o canvas é limpo, então redesenhamos.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      desenhar(alvo.current)
    }
    const observador = new ResizeObserver(ajustar)
    observador.observe(canvas)
    return () => observador.disconnect()
  }, [])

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
