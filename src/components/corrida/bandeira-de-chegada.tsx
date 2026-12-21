import { useEffect, useRef } from 'react'
import type { MotionValue } from 'motion/react'
import { adicionar, remover } from '../../lib/scheduler'
import { COLUNAS, LINHAS, criarBandeira } from '../../efeitos/bandeira'
import { PX } from '../../efeitos/pixel'

/** A altura do mastro da bandeira, em pixels da pixel art. */
const MASTRO = 24

/**
 * A bandeira quadriculada de chegada, em pixel art: um mastro fincado na beirada da pista e o pano no alto dele.
 * O pano é uma ilha rAF (src/efeitos/bandeira.ts, ADR 0001): este componente só cria as colunas de pixels, liga o
 * efeito no scheduler enquanto a bandeira está na tela e entrega a ele um número, o quanto o carro já chegou.
 */
export function BandeiraDeChegada({
  x,
  y,
  sentido,
  comprimento,
  total,
  estatico,
}: {
  x: number
  y: number
  sentido: number
  comprimento: MotionValue<number>
  total: number
  estatico: boolean
}) {
  const panoRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const pano = panoRef.current
    if (!pano || estatico) return
    const colunas = [...pano.children] as SVGGElement[]
    // A chegada: 0 até faltarem 400 px para o fim, 1 quando o carro cruza a linha. Só um número atravessa a fronteira.
    const modulo = criarBandeira(colunas, () => Math.min(1, Math.max(0, 1 - (total - comprimento.get()) / 400)))

    // Só roda enquanto a bandeira está na tela: fora dela, o scheduler nem a chama.
    const observador = new IntersectionObserver(([e]) => (e.isIntersecting ? adicionar(modulo) : remover(modulo)))
    observador.observe(pano)
    return () => {
      observador.disconnect()
      remover(modulo)
    }
  }, [comprimento, total, estatico])

  // As colunas do pano: cada uma é um <g> com LINHAS pixels (rects de 1×1, em unidades de pixel da pixel art).
  // O xadrez é em quadrados de 2×2 pixels. O efeito move e sombreia a coluna inteira.
  const colunas = []
  for (let i = 0; i < COLUNAS; i++) {
    const pixels = []
    for (let j = 0; j < LINHAS; j++) {
      const branco = (Math.floor(i / 2) + Math.floor(j / 2)) % 2 === 0
      pixels.push(<rect key={j} x={i} y={j} width={1} height={1} fill={branco ? '#f2f2f2' : '#16181c'} />)
    }
    colunas.push(<g key={i}>{pixels}</g>)
  }

  // O mastro está em px de tela. O pano está em pixels da pixel art (1 = um pixel) e o scale(PX) o amplia para a tela;
  // por isso o efeito desloca as colunas em pixels inteiros do pano. scale(sentido): se o carro chega da direita para
  // a esquerda, a bandeira é espelhada e tremula para a esquerda.
  return (
    <g className="bandeira" transform={`translate(${x} ${y}) scale(${sentido} 1)`}>
      {/* O mastro: uma haste de 1 pixel de largura, com uma bolinha (2×2) no topo. */}
      <rect className="bandeira__mastro" x={-PX / 2} y={-MASTRO * PX} width={PX} height={MASTRO * PX} />
      <rect className="bandeira__ponta" x={-PX} y={-(MASTRO + 2) * PX} width={PX * 2} height={PX * 2} />
      {/* O pano, preso no mastro pela borda esquerda, a partir do topo. */}
      <g transform={`translate(${PX / 2} ${-MASTRO * PX}) scale(${PX})`}>
        <g ref={panoRef} className="bandeira__pano">
          {colunas}
        </g>
      </g>
    </g>
  )
}

