import { motion, type MotionValue } from 'motion/react'
import type { RefObject } from 'react'
import type { Carro } from './carros'

/** O comprimento máximo da cauda quente atrás do carro, em px. */
const CAUDA = 160
/** A cauda quente que sai da traseira de um carro, na cor do neon dele. Encolhe parado e estica em velocidade
 *  (escala); originX: 1 ancora a escala na ponta colada no carro. */
export function Cauda({ carro, escala, brilho }: { carro: Carro; escala: MotionValue<number>; brilho: MotionValue<number> }) {
  const e = carro.comprimento / carro.largura
  const L = carro.largura
  return (
    <g transform={`scale(${e})`}>
      <motion.rect
        x={-L / 2 - CAUDA / e}
        y={-1.6 / e}
        width={CAUDA / e}
        height={3.2 / e}
        rx={1.6 / e}
        fill={`url(#${carro.nome}-cauda)`}
        style={{ scaleX: escala, originX: 1, opacity: brilho }}
      />
    </g>
  )
}

/**
 * A imagem de um carro, com as rodas girando. Ampliada (escala) e deslocada para que o meio dela e a linha dos pneus
 * caiam na origem.
 *
 * As rodas girando: a MESMA imagem, desenhada de novo por cima, mas recortada num círculo do tamanho do aro
 * (clipPath) e girada em volta do centro dele. Como a roda é redonda, girar o recorte = girar a roda. O clipPath fica
 * no grupo de fora (parado) e o giro no de dentro: assim o círculo do recorte não gira junto, só o que aparece através
 * dele. Quem escreve o giro é colocar(), pelos refs.
 */
export function ImagemDoCarro({ carro, rodasRef }: { carro: Carro; rodasRef: RefObject<(SVGGElement | null)[]> }) {
  const imagem = (
    <image href={carro.imagem} x={-carro.largura / 2} y={-carro.chao} width={carro.largura} height={carro.altura} />
  )
  const e = carro.comprimento / carro.largura
  const L = carro.largura
  return (
    <g transform={`scale(${e})`}>
      {/* O neon embaixo do carro, na cor dele: a luz refletida no chão (elipse com degradê radial) e a fita de LED
          em si, uma linha fina e forte entre as rodas, com brilho. Vem ANTES da imagem, para ficar por baixo.
          A fita é a cor do neon misturada com branco (color-mix): LED aceso é mais claro no centro.
          A "respiração" é a animação CSS do grupo. */}
      <g className="carro__neon">
        <ellipse cx="0" cy={-6 / e} rx={L * 0.52} ry={14 / e} fill={`url(#${carro.nome}-neon-chao)`} />
        <rect
          x={-L * 0.3}
          y={-9 / e}
          width={L * 0.6}
          height={2 / e}
          rx={1 / e}
          style={{ fill: `color-mix(in srgb, ${carro.neon} 55%, white)` }}
          filter="url(#carro-neon-brilho)"
        />
      </g>
      {imagem}
      {carro.rodas.map((_, i) => (
        <g key={i} clipPath={`url(#${carro.nome}-roda-${i})`}>
          <g ref={(el) => void (rodasRef.current[i] = el)}>{imagem}</g>
        </g>
      ))}
    </g>
  )
}

