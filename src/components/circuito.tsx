import './circuito.css'

/**
 * Circuito: o fundo da Abertura. Um autódromo desenhado como as trilhas de uma placa de circuito impresso. O trocadilho
 * é o tema inteiro: "circuito" é a pista e é a eletrônica. Corrida e tecnologia no mesmo traço.
 *
 * Como uma placa de verdade:
 *   - as trilhas só fazem ângulos de 90° e 45° (é o que dá o ar de hardware);
 *   - cada vértice tem uma "via", o furo metalizado onde a trilha muda de camada (um círculo vazado);
 *   - ramais curtos saem do traçado até um pad (um quadradinho de solda), com uma anotação em fonte de código: os
 *     tempos de setor de uma telemetria e chamadas de função.
 *
 * É só um SVG parado, com pouco contraste: fica atrás do conteúdo, nunca ao lado dele. viewBox 1600 × 900 com
 * preserveAspectRatio "slice": o desenho cobre a tela inteira, cortando as sobras, como background-size: cover.
 */

/**
 * O traçado do autódromo, em sentido horário, fechado. Retas e diagonais de 45°. Fica fora do canto superior esquerdo
 * (nome, cargo, atalhos) e do inferior esquerdo (o card Construindo): o fundo nunca passa por trás de texto.
 * Na tela larga, o "slice" corta ~75 unidades em cima e embaixo: nada importante fica fora da faixa 90 a 810.
 */
const TRACADO: [number, number][] = [
  [520, 700],
  [1160, 700],
  [1240, 620],
  [1240, 520],
  [1340, 420],
  [1440, 420],
  [1440, 300],
  [1380, 240],
  [960, 240],
  [900, 300],
  [900, 380],
  [840, 440],
  [620, 440],
  [560, 380],
  [560, 320],
  [500, 260],
  [440, 320],
  [440, 620],
]

/** Os ramais: de um ponto do traçado até o pad, e o texto ao lado do pad (à direita, ou à esquerda). */
const RAMAIS: { de: [number, number]; caminho: [number, number][]; texto: string; lado?: 'esquerda' }[] = [
  { de: [760, 700], caminho: [[760, 770], [800, 810]], texto: 'S1  0:23.481' },
  { de: [1240, 560], caminho: [[1310, 560], [1340, 590]], texto: 'S2  0:31.092' },
  { de: [700, 440], caminho: [[700, 520], [660, 560]], texto: 'S3  0:28.770', lado: 'esquerda' },
  { de: [1160, 240], caminho: [[1160, 170], [1220, 170]], texto: 'lap.best()  // 1:23.343' },
  { de: [440, 470], caminho: [[380, 470], [350, 500]], texto: 'pit.enter()', lado: 'esquerda' },
]

const pontos = (lista: [number, number][]) => lista.map(([x, y]) => `${x},${y}`).join(' ')

export default function Circuito() {
  return (
    <svg className="circuito" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        {/* A malha de pontos da placa: um ladrilho de 24 × 24 com um ponto, repetido pelo fundo inteiro. */}
        <pattern id="circuito-malha" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="12" cy="12" r="1" />
        </pattern>
      </defs>
      <rect className="circuito__malha" width="1600" height="900" fill="url(#circuito-malha)" />

      {/* A pista: um traço largo e fraco (o leito) e, por cima, a trilha fina (o eixo). */}
      <polygon className="circuito__leito" points={pontos(TRACADO)} />
      <polygon className="circuito__trilha" points={pontos(TRACADO)} />
      {/* O setor mais rápido, na cor da marca: a reta dos boxes, como o "setor roxo" da telemetria da F1. */}
      <polyline className="circuito__setor" points={pontos([[520, 700], [1160, 700]])} />

      {/* A linha de largada: um traço curto atravessando a reta. */}
      <line className="circuito__largada" x1={580} y1={684} x2={580} y2={716} />

      {RAMAIS.map((r) => {
        const fim = r.caminho[r.caminho.length - 1]
        const esquerda = r.lado === 'esquerda'
        return (
          <g key={r.texto}>
            <polyline className="circuito__ramal" points={pontos([r.de, ...r.caminho])} />
            <rect className="circuito__pad" x={fim[0] - 5} y={fim[1] - 5} width={10} height={10} />
            <text
              className="circuito__texto"
              x={fim[0] + (esquerda ? -14 : 14)}
              y={fim[1] + 4}
              textAnchor={esquerda ? 'end' : 'start'}
            >
              {r.texto}
            </text>
          </g>
        )
      })}

      {/* As vias, nos vértices do traçado e no começo de cada ramal. */}
      {[...TRACADO, ...RAMAIS.map((r) => r.de)].map(([x, y]) => (
        <circle key={`${x}-${y}`} className="circuito__via" cx={x} cy={y} r={5} />
      ))}
    </svg>
  )
}
