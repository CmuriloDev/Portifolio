import { useEffect, useRef, type PointerEvent } from 'react'
import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import rosto from '../../photos/abertura-rosto.webp'
import capacete from '../../photos/abertura-capacete.webp'
import Construindo from './construindo'
import Atalhos from './atalhos'
import './abertura.css'

/** Quantos quadros o vídeo tem (public/abertura/quadros/001.webp a 241.webp) e a URL de cada um (i começa em 0). */
const QUADROS = 241
const urlDoQuadro = (i: number) => `/abertura/quadros/${String(i + 1).padStart(3, '0')}.webp`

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
 *   1. o retrato parado: a foto do rosto e, por cima, a do capacete, que só aparece num círculo em volta do ponteiro.
 *      As duas fotos foram geradas alinhadas pixel a pixel, então o círculo só "troca a cabeça". Elas somem nos
 *      primeiros 4% do scroll, e o vídeo (que começa nesse mesmo quadro) assume;
 *   2. o véu: preto, aparece no fim, para a passagem ao Sobre não ter corte;
 *   3. os textos (nome, cargo, atalhos, o card do Hypi), que saem de cena no começo da rolagem.
 */
export default function Abertura() {
  const trilhoRef = useRef<HTMLElement>(null)
  const palcoRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Os quadros carregados e o índice que o scroll pede agora. Refs, e não estado: mudam a cada quadro de rolagem e
  // só o canvas precisa saber; com useState, o React renderizaria o componente inteiro a cada pixel rolado.
  const quadros = useRef<HTMLImageElement[]>([])
  const alvo = useRef(0)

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

  /** Desenha o quadro i "cobrindo" o canvas, como o object-fit: cover das fotos: escala pelo lado que falta e
   *  centraliza. Assim o rosto (no centro do vídeo) fica no centro em qualquer proporção de tela. */
  function desenhar(i: number) {
    const canvas = canvasRef.current
    const img = quadros.current[i]
    if (!canvas || !img?.complete || img.naturalWidth === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const escala = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight)
    const w = img.naturalWidth * escala
    const h = img.naturalHeight * escala
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  }

  // A cada mudança do progresso: converte em índice de quadro e desenha, se mudou. useMotionValueEvent escuta o
  // MotionValue sem renderizar o componente.
  useMotionValueEvent(p, 'change', (v) => {
    const i = Math.round(Math.min(1, Math.max(0, v / FIM_DO_VIDEO)) * (QUADROS - 1))
    if (i === alvo.current) return
    alvo.current = i
    desenhar(i)
  })

  // Pré-carrega todos os quadros. new Image() baixa a imagem sem pô-la na página; quando o quadro que o scroll pede
  // agora termina de chegar, desenha na hora (sem isso, rolar antes do download deixaria a tela velha).
  useEffect(() => {
    quadros.current = Array.from({ length: QUADROS }, (_, i) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        if (i === alvo.current) desenhar(i)
      }
      img.src = urlDoQuadro(i)
      return img
    })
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

  // O círculo do capacete segue o ponteiro: gravamos a posição em variáveis CSS no palco, e o mask-image do capacete
  // (no CSS) as lê. Só uma escrita de estilo por movimento, sem React no caminho.
  function moverPonteiro(e: PointerEvent<HTMLDivElement>) {
    const palco = palcoRef.current
    if (!palco) return
    const caixa = palco.getBoundingClientRect()
    palco.style.setProperty('--x', `${e.clientX - caixa.left}px`)
    palco.style.setProperty('--y', `${e.clientY - caixa.top}px`)
  }

  return (
    <section ref={trilhoRef} className="abertura" id="abertura">
      <div
        ref={palcoRef}
        className="abertura__palco"
        onPointerMove={moverPonteiro}
        onPointerEnter={() => palcoRef.current?.setAttribute('data-revelando', '')}
        onPointerLeave={() => palcoRef.current?.removeAttribute('data-revelando')}
      >
        <canvas ref={canvasRef} className="abertura__video" aria-hidden="true" />

        <motion.div className="abertura__retrato" style={{ opacity: retratoOpacidade }}>
          <img className="abertura__foto" src={rosto} alt="Carlos Murilo dirigindo um carro à noite, iluminado por neon azul" />
          <motion.img
            className="abertura__foto abertura__capacete"
            src={capacete}
            alt=""
            aria-hidden="true"
            style={{ opacity: capaceteOpacidade }}
          />
        </motion.div>

        <motion.div className="abertura__veu" style={{ opacity: veuOpacidade }} aria-hidden="true" />

        <motion.div className="abertura__textos" style={{ opacity: textosOpacidade, '--cliques': textosCliques } as never}>
          <header className="abertura__topo">
            <h1 className="abertura__nome">Carlos Murilo</h1>
            <p className="abertura__apresentacao">Desenvolvedor Full-Stack e AI Engineer</p>
            {/* Os atalhos de contato, logo abaixo de quem eu sou: "quem é → onde achar" num bloco só. */}
            <Atalhos />
          </header>

          <Construindo />

          <span className="abertura__rolar" aria-hidden="true">
            {'// role para começar ↓'}
          </span>
        </motion.div>
      </div>
    </section>
  )
}
