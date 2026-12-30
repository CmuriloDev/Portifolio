import { useEffect, useRef, type RefObject } from 'react'

/**
 * Um vídeo guiado pela rolagem, desenhado quadro a quadro num <canvas> (a mesma técnica da Abertura). Pular para um
 * instante exato de um <video> engasga: o navegador só salta com precisão para os quadros-chave. Com uma imagem por
 * quadro, quem manda é a rolagem.
 *
 * Opções:
 *   pasta(): a pasta com os quadros (001.webp, 002.webp...) dentro de public/;
 *   total: quantos quadros há;
 *   foco: o ponto da imagem (0 a 1, na horizontal) que fica visível quando a tela corta as laterais (o "cover");
 *   ativo: só começa a baixar quando for true (a seção perto da tela), para não disputar banda com o começo do site.
 *
 * Devolve mostrar(fração): desenha o quadro daquela fração do vídeo (0 = primeiro, 1 = último).
 */
export function useQuadros(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  opcoes: { pasta: () => string; total: number; foco?: number; ativo: boolean },
) {
  const { total, foco = 0.5, ativo } = opcoes
  const pastaDe = useRef(opcoes.pasta)
  // Refs, e não estado: mudam a cada quadro rolado e só o canvas precisa saber (com useState, o React renderizaria o
  // componente inteiro a cada pixel).
  const quadros = useRef<HTMLImageElement[]>([])
  const alvo = useRef(0)
  const mostrado = useRef(-1)

  const pronto = (i: number) => {
    const img = quadros.current[i]
    return !!img && img.complete && img.naturalWidth > 0
  }

  /** O quadro já carregado mais perto de i: rolar antes de o download acabar mostra um vizinho, não uma tela vazia. */
  const maisProximo = (i: number) => {
    for (let d = 0; d < total; d++) {
      if (i - d >= 0 && pronto(i - d)) return i - d
      if (i + d < total && pronto(i + d)) return i + d
    }
    return -1
  }

  /** Desenha cobrindo o canvas (como object-fit: cover), com o corte das laterais centrado em "foco". */
  const desenhar = (pedido: number) => {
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
    // x: põe o ponto "foco" da imagem no meio do canvas, sem deixar sobrar borda vazia de nenhum lado.
    const x = Math.min(0, Math.max(canvas.width - w, canvas.width / 2 - w * foco))
    ctx.drawImage(img, x, (canvas.height - h) / 2, w, h)
  }

  /**
   * Iguala os pixels do canvas aos da tela, mas nunca acima dos pixels da fonte. Num celular de tela densa, o canvas
   * pediria 1688 px de altura para um vídeo de 1080: desenhar num canvas maior que a fonte não ganha nitidez (os
   * pixels a mais são inventados pela ampliação, que o CSS faz igual) e custa caro a cada quadro, porque o canvas
   * inteiro é enviado para a placa de vídeo. Com o teto, a imagem na tela é a mesma.
   */
  const observador = useRef<ResizeObserver | null>(null)
  const ajustar = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const img = quadros.current.find((q) => q?.naturalWidth)
    // "cover" em px de CSS por px da fonte; o inverso é o máximo de px de canvas que ainda têm um px de fonte atrás.
    const cobre = img ? Math.max(canvas.clientWidth / img.naturalWidth, canvas.clientHeight / img.naturalHeight) : 0
    const escala = cobre ? Math.min(dpr, 1 / cobre) : dpr
    const w = Math.round(canvas.clientWidth * escala)
    const h = Math.round(canvas.clientHeight * escala)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    desenhar(alvo.current)
  }

  const mostrar = (fracao: number) => {
    const i = Math.round(Math.min(1, Math.max(0, fracao)) * (total - 1))
    if (i === alvo.current && mostrado.current === i) return
    alvo.current = i
    desenhar(i)
  }

  // Baixa todos os quadros quando "ativo" vira true: primeiro 1 a cada 8, depois os que faltam a cada 4, 2 e 1. Em
  // poucos segundos o vídeo inteiro já funciona "picotado" e vai ficando liso.
  useEffect(() => {
    if (!ativo || quadros.current.length) return
    const pasta = pastaDe.current()
    const lista: HTMLImageElement[] = new Array(total)
    quadros.current = lista
    const vistos = new Set<number>()
    for (const passo of [8, 4, 2, 1]) {
      for (let i = 0; i < total; i += passo) {
        if (vistos.has(i)) continue
        vistos.add(i)
        const img = new Image()
        img.decoding = 'async'
        img.onload = () => {
          // O primeiro quadro que chega diz o tamanho da fonte: reajusta o canvas com o teto.
          if (!quadros.current.some((q, j) => j !== i && q?.complete && q.naturalWidth)) ajustar()
          const pedido = alvo.current
          if (mostrado.current === -1 || Math.abs(i - pedido) < Math.abs(mostrado.current - pedido)) desenhar(pedido)
        }
        img.src = `${import.meta.env.BASE_URL}${pasta}/${String(i + 1).padStart(3, '0')}.webp`
        lista[i] = img
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo, total])

  // O canvas tem o tamanho da caixa (CSS) e o da imagem (width/height, em pixels reais): sem igualar os dois, a imagem
  // estica ou borra. Mudar o tamanho limpa o canvas, então redesenha.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    observador.current = new ResizeObserver(ajustar)
    observador.current.observe(canvas)
    return () => observador.current?.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return mostrar
}

/** 1080p ou 720p, pelo mesmo critério da Abertura: economia de dados, rede lenta ou tela que não precisa de mais. */
export function escolherResolucao(base: string) {
  const conexao = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const economia = conexao?.saveData === true || ['slow-2g', '2g', '3g'].includes(conexao?.effectiveType ?? '')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const alturaNecessaria = Math.max(window.innerHeight, (window.innerWidth * 9) / 16) * dpr
  return economia || alturaNecessaria <= 760 ? `${base}/quadros-720` : `${base}/quadros`
}
