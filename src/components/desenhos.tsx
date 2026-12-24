import { useId } from 'react'
import { motion, useReducedMotion, type Transition } from 'motion/react'
import eclipse from '../../photos/eclipse-sobre.webp'
import eclipseLinhas from '../../photos/eclipse-sobre-linhas.webp'

/**
 * Os desenhos do Sobre: um por área de atuação, cada um uma peça do carro no traço do esqueleto do capacete (linhas
 * finas de neon), que ganha vida quando `ativo` (o mouse sobre o módulo, ou um toque):
 *   - Carroceria (front-end): o perfil do Eclipse em linhas de neon, pintado e despintado por uma máscara que vai e
 *     volta. O front-end é a carroceria: o que o usuário vê e toca;
 *   - Motor (back-end e dados): o bloco em corte, com os pistões trabalhando na ordem de ignição e o combustível
 *     (os pacotes, azul e laranja como os rastros da pista) entrando e o escape saindo. O que trabalha sob o capô;
 *   - Visão (IA aplicada): o carro visto de cima numa pista; o sensor varre a frente e detecta os objetos, com caixas
 *     e a confiança de cada detecção. IA percebendo o mundo;
 *   - Roda (engenharia): a roda em vista explodida (cubo, aro, pneu e porcas) que se monta no eixo, com a cota de
 *     torque. Montagem precisa, peça por peça.
 *
 * Todos usam a mesma caixa (viewBox 344 × 110) e as classes de sobre.css (.desenho__linha, __fraca, __forte...).
 */

const CAIXA = '0 0 344 110'
type Props = { ativo: boolean }

/** A transição das animações do Motion; com movimento reduzido, tudo vai direto ao estado final. */
function useTransicao(t: Transition): Transition {
  return useReducedMotion() ? { duration: 0 } : t
}

/** useId tem ":" no meio, que quebra o url(#...): ficamos só com letras, números, - e _. */
const useIdLimpo = () => useId().replace(/[^\w-]/g, '')

// ---------------------------------------------------------------------------------------------------------------
// Carroceria: o Eclipse da ilustração photos/eclipse-brian-pixel.jpeg (recortado do fundo, virado para a direita e
// com os vidros transparentes). Embaixo, ele só no traço: o contorno e as linhas finas do desenho (porta, vidros,
// rodas), tirados da própria imagem (photos/eclipse-sobre-linhas.webp); por cima, a pintura, revelada por uma
// máscara de borda ondulada que vai e volta sem parar.
// ---------------------------------------------------------------------------------------------------------------

export function Carroceria({ ativo }: Props) {
  const id = useIdLimpo()
  // Ativo: a máscara vai de 0 à largura toda e volta, sem parar (repeatType "reverse"). Parado: recolhe.
  const transicao = useTransicao(
    ativo
      ? { duration: 1.8, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', repeatDelay: 0.5 }
      : { duration: 0.5 },
  )
  // A imagem ocupa a largura toda do desenho (344) com a proporção dela (720 × 213), apoiada na linha do chão (y 104).
  const altura = (344 * 213) / 720
  const imagem = { href: eclipse, x: 0, y: 104 - altura, width: 344, height: altura }
  return (
    <svg className="desenho" viewBox={CAIXA} preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <defs>
        <filter id={`onda-${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* Pinta o traço (branco na imagem) com a cor neon dos outros desenhos: a cor (feFlood) só fica onde a imagem
            tem traço (feComposite "in" com a transparência dela). */}
        <filter id={`neon-${id}`}>
          <feFlood style={{ floodColor: 'var(--neon)', floodOpacity: 0.9 }} />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
        <mask id={`tinta-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="344" height="110">
          <motion.rect
            x="-20"
            y="-10"
            height="130"
            fill="#fff"
            filter={`url(#onda-${id})`}
            initial={false}
            animate={{ width: ativo ? [0, 400] : 0 }}
            transition={transicao}
          />
        </mask>
      </defs>

      <path className="desenho__fraca" d="M 4 104.5 H 340" />

      {/* Embaixo, o Eclipse só no traço (contorno, porta, vidros e rodas); por cima, o colorido, revelado pela
          máscara que vai e volta. Os vidros da imagem são transparentes, então o fundo do card aparece por eles. */}
      <image {...imagem} href={eclipseLinhas} filter={`url(#neon-${id})`} />
      <image {...imagem} mask={`url(#tinta-${id})`} />
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Motor: o bloco de quatro cilindros em corte. Cada pistão (com a biela) sobe e desce no CSS, defasado na ordem de
// ignição 1-3-4-2; no ponto morto superior, a vela solta uma faísca. O combustível (pacotes azuis) entra pela
// galeria de cima e o escape (pacotes laranja) sai pela de baixo, como os rastros de luz da pista.
// ---------------------------------------------------------------------------------------------------------------

/** Os cilindros: a posição (x do começo) e o atraso da animação, na ordem de ignição 1-3-4-2. Com o ciclo de 0,8 s,
 *  cada cilindro está um quarto de volta depois do anterior nessa ordem. */
const CILINDROS = [
  { x: 74, atraso: 0 },
  { x: 128, atraso: -0.6 },
  { x: 182, atraso: -0.2 },
  { x: 236, atraso: -0.4 },
]

export function Motor({ ativo }: Props) {
  return (
    <svg
      className={`desenho${ativo ? ' desenho--ativo' : ''}`}
      viewBox={CAIXA}
      preserveAspectRatio="xMinYMid meet"
      aria-hidden="true"
    >
      {/* A admissão: entra pela esquerda (IN), corre pela galeria de cima e desce em cada cilindro. */}
      <path className="desenho__trilho" d="M 4 12 H 280" />
      {CILINDROS.map((c) => (
        <path key={`a${c.x}`} className="desenho__trilho" d={`M ${c.x + 21} 12 V 24`} />
      ))}
      <path
        className="desenho__pacote desenho__pacote--azul"
        d="M 4 12 H 280"
        pathLength="100"
        style={{ animationDuration: '1.3s' }}
      />
      <text className="desenho__rotulo desenho__rotulo--canto" x="4" y="7">
        IN
      </text>

      {/* O escape: sai pela galeria de baixo e vai para a direita (OUT). */}
      <path className="desenho__trilho" d="M 74 104 H 340" />
      <path
        className="desenho__pacote desenho__pacote--laranja"
        d="M 74 104 H 340"
        pathLength="100"
        style={{ animationDuration: '1.1s' }}
      />
      <text className="desenho__rotulo desenho__rotulo--canto" x="318" y="99">
        OUT
      </text>

      {/* O bloco e os cilindros (as paredes). */}
      <rect className="desenho__linha" x="64" y="24" width="226" height="74" rx="3" />
      {CILINDROS.map((c) => (
        <path key={`p${c.x}`} className="desenho__fraca" d={`M ${c.x} 26 V 70 M ${c.x + 42} 26 V 70`} />
      ))}

      {/* O virabrequim: o eixo, embaixo. */}
      <path className="desenho__fraca" d="M 64 88 H 290" />

      {CILINDROS.map((c) => (
        <g key={c.x}>
          {/* A faísca da vela, no topo do cilindro. */}
          <path
            className="desenho__faisca"
            d={`M ${c.x + 21} 26 l -3 5 h 5 l -3 5`}
            style={{ animationDelay: `${c.atraso}s` }}
          />
          {/* O pistão com a biela: um grupo só, que sobe e desce (translateY no CSS). */}
          <g className="desenho__pistao" style={{ animationDelay: `${c.atraso}s` }}>
            <rect className="desenho__peca" x={c.x + 3} y="32" width="36" height="14" rx="1.5" />
            <path className="desenho__fraca" d={`M ${c.x + 3} 36 H ${c.x + 39} M ${c.x + 3} 40 H ${c.x + 39}`} />
            <path className="desenho__linha" d={`M ${c.x + 21} 46 L ${c.x + 21} 66`} />
            <circle className="desenho__linha" cx={c.x + 21} cy="68" r="3" />
          </g>
        </g>
      ))}
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Visão: a pista vista de cima, com o nosso carro à esquerda. O sensor cobre um leque à frente; no hover, uma linha
// varre o leque e as detecções aparecem uma a uma: a caixa em volta de cada objeto e o rótulo com a confiança.
// ---------------------------------------------------------------------------------------------------------------

/** O ponto de onde o sensor enxerga: o para-choque dianteiro do nosso carro. */
const SENSOR = { x: 70, y: 57 }
/** Os objetos na pista e a caixa de cada detecção [x, y, largura, altura]. */
const OBJETOS = [
  { rotulo: 'cone 0.91', caixa: [140, 26, 16, 16] },
  { rotulo: 'carro 0.97', caixa: [206, 46, 50, 22] },
  { rotulo: 'cone 0.88', caixa: [168, 74, 16, 16] },
]

export function Visao({ ativo }: Props) {
  const id = useIdLimpo()
  // O leque: um setor de círculo de ±26° em volta do eixo do carro, com raio 270 (até o fim da caixa).
  const raio = 270
  const abertura = (26 * Math.PI) / 180
  const borda = (s: number) =>
    `${(SENSOR.x + raio * Math.cos(abertura * s)).toFixed(1)} ${(SENSOR.y + raio * Math.sin(abertura * s)).toFixed(1)}`
  const leque = `M ${SENSOR.x} ${SENSOR.y} L ${borda(-1)} A ${raio} ${raio} 0 0 1 ${borda(1)} Z`

  return (
    <svg
      className={`desenho${ativo ? ' desenho--ativo' : ''}`}
      viewBox={CAIXA}
      preserveAspectRatio="xMinYMid meet"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`leque-${id}`} cx={SENSOR.x} cy={SENSOR.y} r={raio} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7cc4ff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#7cc4ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`cena-${id}`}>
          <rect x="0" y="8" width="344" height="94" />
        </clipPath>
      </defs>

      {/* A pista: as bordas e a faixa central tracejada. */}
      <path className="desenho__linha" d="M 0 8 H 344 M 0 102 H 344" />
      <path className="desenho__fraca desenho__linha--tracejada" d="M 0 55 H 344" />

      <g clipPath={`url(#cena-${id})`}>
        {/* O leque do sensor (fraco parado, aceso no hover) e a linha que o varre. */}
        <path className="desenho__leque" d={leque} fill={`url(#leque-${id})`} />
        <path className="desenho__varredura" d={`M ${SENSOR.x} ${SENSOR.y} H ${SENSOR.x + raio}`} />
      </g>

      {/* Os objetos: dois cones (um círculo com o miolo) e um carro à frente (visto de cima). */}
      <circle className="desenho__linha" cx="148" cy="34" r="5" />
      <circle className="desenho__fraca" cx="148" cy="34" r="2" />
      <circle className="desenho__linha" cx="176" cy="82" r="5" />
      <circle className="desenho__fraca" cx="176" cy="82" r="2" />
      <rect className="desenho__linha" x="210" y="49" width="42" height="16" rx="5" />
      <path className="desenho__fraca" d="M 222 50 V 64 M 240 50 V 64" />

      {/* O nosso carro, de cima: a carroceria, o para-brisa e o vidro traseiro. */}
      <rect className="desenho__peca" x="22" y="49" width="48" height="16" rx="5" />
      <path className="desenho__linha" d="M 50 50 V 64 M 30 51 V 63" />

      {/* As detecções: cada caixa com o rótulo em cima, aparecendo uma depois da outra. */}
      {OBJETOS.map((o, i) => (
        <Deteccao key={o.rotulo} {...o} ativo={ativo} atraso={0.35 + i * 0.3} />
      ))}
    </svg>
  )
}

function Deteccao(props: { rotulo: string; caixa: number[]; ativo: boolean; atraso: number }) {
  const { rotulo, caixa, ativo, atraso } = props
  const transicao = useTransicao({ duration: 0.2, delay: ativo ? atraso : 0 })
  const [x, y, w, h] = caixa
  return (
    <motion.g initial={false} animate={{ opacity: ativo ? 1 : 0 }} transition={transicao}>
      <rect className="desenho__deteccao" x={x} y={y} width={w} height={h} />
      <rect className="desenho__etiqueta" x={x} y={y - 9} width={rotulo.length * 4.6 + 4} height="9" />
      <text className="desenho__etiqueta-texto" x={x + 2} y={y - 2.4}>
        {rotulo}
      </text>
    </motion.g>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Roda: vista explodida de desenho técnico, em corte. Sobre o eixo (traço-ponto), da esquerda para a direita: o cubo
// com os prisioneiros, o aro, o pneu e as porcas. No hover, tudo desliza (mola) até se montar: o aro entra no pneu,
// os dois encostam no cubo e as porcas entram nos prisioneiros. Os balões somem e aparece a cota de torque.
// ---------------------------------------------------------------------------------------------------------------

/** Cada peça desenhada em volta da própria origem (0, 55). `separada` e `montada` são o x de cada estado. */
const PECAS_RODA = [
  {
    nome: 'cubo',
    // O cubo: um disco fino com o flange e dois prisioneiros saindo para a direita.
    d: 'M 0 -30 H 8 V -12 H 14 V 12 H 8 V 30 H 0 Z M 8 -20 H 34 M 8 20 H 34',
    balao: 6,
    separada: 26,
    montada: 118,
  },
  {
    nome: 'aro',
    // O aro em corte: as duas abas (as bordas que seguram o pneu) e o centro, por onde passam os prisioneiros.
    d: 'M 0 -36 H 4 V -30 H 2 V -6 H 22 V -30 H 20 V -36 H 24 V 36 H 20 V 30 H 22 V 6 H 2 V 30 H 4 V 36 H 0 Z',
    balao: 12,
    separada: 96,
    montada: 128,
  },
  {
    nome: 'pneu',
    // O pneu em corte: dois blocos (em cima e embaixo do aro), com os sulcos da banda de rodagem.
    d:
      'M -2 -50 H 28 Q 32 -50 32 -46 V -36 H -6 V -46 Q -6 -50 -2 -50 Z ' +
      'M -6 36 H 32 V 46 Q 32 50 28 50 H -2 Q -6 50 -6 46 Z ' +
      'M 4 -50 V -44 M 13 -50 V -44 M 22 -50 V -44 M 4 50 V 44 M 13 50 V 44 M 22 50 V 44',
    balao: 13,
    separada: 186,
    montada: 128,
  },
  {
    nome: 'porcas',
    // As porcas: dois sextavados em perfil, na altura dos prisioneiros.
    d: 'M 0 -25 H 9 V -15 H 0 Z M 0 15 H 9 V 25 H 0 Z',
    balao: 4,
    separada: 284,
    montada: 152,
  },
]

export function Roda({ ativo }: Props) {
  const suave = useTransicao({ duration: 0.3 })
  const cota = useTransicao({ duration: 0.4, delay: ativo ? 0.55 : 0 })
  return (
    <svg className="desenho" viewBox={CAIXA} preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      {/* O eixo: traço-ponto, a convenção de linha de centro do desenho técnico. */}
      <path className="desenho__eixo" d="M 6 55 H 338" />

      {PECAS_RODA.map((p, i) => (
        <PecaDaRoda key={p.nome} peca={p} indice={i} ativo={ativo} suave={suave} />
      ))}

      {/* A cota do conjunto montado: o torque das porcas, com a linha de chamada até elas. */}
      <motion.g initial={false} animate={{ opacity: ativo ? 1 : 0 }} transition={cota}>
        <path className="desenho__forte" d="M 161 35 L 190 16 H 262" />
        <text className="desenho__rotulo desenho__rotulo--forte" x="194" y="12">
          torque 110 N·m
        </text>
      </motion.g>
    </svg>
  )
}

function PecaDaRoda(props: { peca: (typeof PECAS_RODA)[number]; indice: number; ativo: boolean; suave: Transition }) {
  const { peca, indice, ativo, suave } = props
  // As porcas entram por último: chegam depois que o resto se montou.
  const mola = useTransicao({
    type: 'spring',
    stiffness: 150,
    damping: 18,
    delay: ativo && peca.nome === 'porcas' ? 0.25 : 0,
  })
  return (
    <motion.g initial={false} animate={{ x: ativo ? peca.montada : peca.separada }} transition={mola}>
      <path className="desenho__peca" d={peca.d} transform="translate(0 55)" />
      {/* O balão: o número da peça, ligado a ela por uma linha de chamada. */}
      <motion.g initial={false} animate={{ opacity: ativo ? 0 : 1 }} transition={suave}>
        <path className="desenho__fraca" d={`M ${peca.balao} 3 V 0`} />
        <text className="desenho__rotulo" x={peca.balao} y="-2" textAnchor="middle">
          {String(indice + 1).padStart(2, '0')}
        </text>
      </motion.g>
    </motion.g>
  )
}
