import { useId, type Ref } from 'react'
import mascaraPng from '../../photos/mascara.png'
import { CONTORNO_EXTERNO, CONTORNO_VISOR } from './mascara-contorno'

/**
 * Máscara: aparece sobre o rosto na Abertura só onde o ponteiro passa, como tinta (efeito em src/efeitos/tinta.ts).
 *
 * O corpo é uma foto (photos/mascara.png), montada no Photopea em cima da própria foto da Abertura e exportada no
 * mesmo tamanho dela (3517 × 2467). O viewBox tem esse tamanho, então a imagem e cada coordenada abaixo caem no mesmo
 * pixel da foto em qualquer tela. A lente do PNG é um buraco transparente: o vidro, a matriz e a luz são do código.
 *
 * O visor é uma matriz de LEDs: o vidro inteiro é coberto por pontos, quase todos apagados, e só os pontos que caem
 * sobre os X ficam acesos. Um LED real é discreto, estoura para branco no centro e só mostra cor na borda e no halo;
 * e luz só parece forte perto de sombra, por isso o vidro escurece longe dos olhos.
 *
 * Camadas, de trás para a frente:
 *   0. a marca: o contorno da Máscara em verde neon (o mesmo do código arremessado), com um pulso de luz correndo, que convida a passar o ponteiro.
 *      Ela é o negativo da tinta: aparece onde a Máscara está escondida e some onde a tinta a revela;
 *   1. dentro do recorte da lente: vidro fumê → sombra de profundidade → pontos apagados → luz do LED no vidro →
 *      pontos acesos com bloom → reflexo;
 *   2. o PNG da máscara;
 *   3. a luz do LED vazando para o plástico, recortada pela silhueta do PNG (máscara alfa);
 *   4. os caracteres de código arremessados quando o ponteiro passa sobre a Máscara.
 */

/** Centro de cada X, em coordenadas do viewBox: sobre os olhos do autor na foto. */
const CENTRO_OLHOS = {
  esq: { x: 1543, y: 903.5 },
  dir: { x: 1977, y: 903.5 },
} as const

/** A área do vidro: cobre o buraco da lente do PNG (x ≈ 1308 a 2211, y ≈ 742 a 1170), com folga sob a armação. */
const LENTE = { x: 1296, y: 730, largura: 927, altura: 452, raio: 150 }

const LARGURA = 3517
const ALTURA = 2467

/** Distância entre os centros de dois pontos vizinhos da matriz, e o raio de cada ponto (o resto é o vão escuro). */
const PASSO = 18
const RAIO_PONTO = 6.5
/** Um ponto acende se o centro dele estiver a menos disso de uma das retas do X: define a espessura do traço. */
const ESPESSURA = 11

/** Quantas gotas de tinta podem existir ao mesmo tempo (o pool que src/efeitos/tinta.ts reaproveita). */
const GOTAS = 120
/** Quantos caracteres arremessados podem existir ao mesmo tempo. */
const RESPINGOS = 60

/** Os X, como pares de segmentos [x1, y1, x2, y2]: as duas diagonais de cada olho. */
const SEGMENTOS: [number, number, number, number][] = [
  [1476, 823, 1610, 984],
  [1610, 823, 1476, 984],
  [1908, 823, 2046, 984],
  [2046, 823, 1908, 984],
]

/** Distância de um ponto (px, py) até o segmento AB: projeta o ponto na reta, prende a projeção entre A e B (t entre
 *  0 e 1) e mede até ali. Sem o clamp, mediríamos até a reta infinita, e o X teria braços sem fim. */
function distanciaAoSegmento(px: number, py: number, [ax, ay, bx, by]: [number, number, number, number]) {
  const abx = bx - ax
  const aby = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)))
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby))
}

/** Os pontos acesos: percorre a grade da matriz e fica com os que caem sobre algum segmento. Roda uma vez, quando o
 *  módulo carrega: o desenho é fixo, não tem por que recalcular a cada render. A grade começa em PASSO/2, a mesma
 *  origem do <pattern> dos pontos apagados, então os acesos caem exatamente em cima deles. */
const PONTOS_ACESOS: { x: number; y: number }[] = []
for (let y = PASSO / 2; y < ALTURA; y += PASSO) {
  if (y < 800 || y > 1010) continue
  for (let x = PASSO / 2; x < LARGURA; x += PASSO) {
    if (x < 1450 || x > 2070) continue
    if (SEGMENTOS.some((segmento) => distanciaAoSegmento(x, y, segmento) < ESPESSURA)) PONTOS_ACESOS.push({ x, y })
  }
}

export default function Mascara({ ref }: { ref?: Ref<SVGSVGElement> }) {
  // useId gera um id único por instância: ids de gradient, filter e mask são globais no documento, e dois iguais
  // colidiriam. Os caracteres que o React usa no id quebram o url(#...), então ficamos só com letras, números, - e _.
  const id = useId().replace(/[^\w-]/g, '')
  const luz = `luz-${id}`
  const reflexo = `reflexo-${id}`
  const recorteLente = `lente-${id}`
  const silhueta = `silhueta-${id}`
  const gradeApagada = `grade-${id}`
  const pontoAceso = `ponto-${id}`
  const bloom = `bloom-${id}`
  const profundidade = `profundidade-${id}`
  const claroNoOlho = `claro-${id}`
  const tinta = `tinta-${id}`
  const liquido = `liquido-${id}`
  const brilhoCodigo = `brilho-codigo-${id}`
  const gotas = `gotas-${id}`
  const semTinta = `sem-tinta-${id}`
  const brilhoMarca = `brilho-marca-${id}`

  return (
    <svg ref={ref} className="mascara" viewBox={`0 0 ${LARGURA} ${ALTURA}`} fill="none" aria-hidden="true">
      <defs>
        {/* Luz que cai com a distância: branco-azulado no centro, apagando até a borda. */}
        <radialGradient id={luz}>
          <stop offset="0%" stopColor="#e6f6ff" stopOpacity="0.9" />
          <stop offset="25%" stopColor="#8fd8ff" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#3aa8ff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#3aa8ff" stopOpacity="0" />
        </radialGradient>

        {/* Um LED aceso: centro estourado em branco, cor só na borda. */}
        <radialGradient id={pontoAceso}>
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#e8f8ff" />
          <stop offset="80%" stopColor="#6fd0ff" />
          <stop offset="100%" stopColor="#2a8fff" />
        </radialGradient>

        {/* A matriz apagada: um <pattern> é um "azulejo" repetido. Cada azulejo tem PASSO × PASSO e um ponto no meio.
            userSpaceOnUse mede o azulejo em unidades do viewBox, então a grade bate com a dos pontos acesos. */}
        <pattern id={gradeApagada} width={PASSO} height={PASSO} patternUnits="userSpaceOnUse">
          <circle cx={PASSO / 2} cy={PASSO / 2} r={RAIO_PONTO} fill="#3a4654" fillOpacity="0.45" />
          {/* Um fio de brilho no topo de cada ponto: a lentinha do LED apagado pegando luz do ambiente. */}
          <circle cx={PASSO / 2 - 1.5} cy={PASSO / 2 - 2} r="1.6" fill="#ffffff" fillOpacity="0.08" />
        </pattern>

        {/* Bloom: o brilho em camadas. Cada feGaussianBlur borra a imagem com um raio (stdDeviation); o feMerge empilha
            as camadas, da mais larga à original. A camada larga é tingida de azul: feFlood pinta tudo de uma cor e o
            feComposite "in" mantém essa cor só onde o blur tem alfa. O filtro precisa de uma região maior que o
            desenho (x, y, width, height), senão o halo é cortado na borda dos pontos. */}
        <filter id={bloom} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="curto" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="medio" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="30" result="largoAlfa" />
          <feFlood floodColor="#3aa8ff" floodOpacity="0.9" />
          <feComposite in2="largoAlfa" operator="in" result="largo" />
          <feMerge>
            <feMergeNode in="largo" />
            <feMergeNode in="medio" />
            <feMergeNode in="medio" />
            <feMergeNode in="curto" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Sombra de profundidade: uma máscara de luminância (branco = mostra, preto = esconde). Branco no vidro todo,
            com um "furo" preto e degradê em cada olho: o preto da sombra aparece longe dos LEDs e some perto deles. */}
        <radialGradient id={claroNoOlho}>
          <stop offset="0%" stopColor="#000000" />
          <stop offset="55%" stopColor="#000000" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <mask id={profundidade} maskUnits="userSpaceOnUse" x="0" y="0" width={LARGURA} height={ALTURA}>
          <rect x={LENTE.x} y={LENTE.y} width={LENTE.largura} height={LENTE.altura} fill="#ffffff" />
          <circle cx={CENTRO_OLHOS.esq.x} cy={CENTRO_OLHOS.esq.y} r="300" fill={`url(#${claroNoOlho})`} />
          <circle cx={CENTRO_OLHOS.dir.x} cy={CENTRO_OLHOS.dir.y} r="300" fill={`url(#${claroNoOlho})`} />
        </mask>

        {/* Reflexo da lente: uma faixa clara na diagonal, como a luz do ambiente batendo no vidro. */}
        <linearGradient id={reflexo} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="35%" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.06" />
        </linearGradient>

        <clipPath id={recorteLente}>
          <rect data-lente="" x={LENTE.x} y={LENTE.y} width={LENTE.largura} height={LENTE.altura} rx={LENTE.raio} />
        </clipPath>

        {/* Máscara alfa: usa a transparência do PNG como molde. Opaco = mostra, transparente = esconde. */}
        <mask id={silhueta} maskUnits="userSpaceOnUse" x="0" y="0" width={LARGURA} height={ALTURA} style={{ maskType: 'alpha' }}>
          <image href={mascaraPng} width={LARGURA} height={ALTURA} />
        </mask>

        {/* Líquido: transforma gotas soltas numa poça de tinta.
            1. feGaussianBlur borra as gotas: as vizinhas se misturam num borrão só;
            2. feColorMatrix mexe só no alfa (última linha): alfa × 22 − 9. Onde o borrão é fraco, vira 0; onde é
               forte, vira 1. A borda fica dura de novo, mas agora as gotas que se tocavam estão fundidas (o truque "gooey");
            3. feTurbulence gera um ruído e feDisplacementMap empurra cada pixel conforme esse ruído: a borda deixa de
               ser redonda e fica irregular, com cara de tinta respingada. */}
        <filter id={liquido} filterUnits="userSpaceOnUse" x="0" y="0" width={LARGURA} height={ALTURA} colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="28" result="borrao" />
          <feColorMatrix in="borrao" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="poca" />
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="4" result="ruido" />
          <feDisplacementMap in="poca" in2="ruido" scale="70" xChannelSelector="R" yChannelSelector="G" />
        </filter>

        {/* Brilho dos caracteres: o mesmo bloom dos LEDs, mais leve (dois borrões em vez de três), porque são até 60
            textos se movendo e cada quadro refaz o filtro. */}
        <filter id={brilhoCodigo} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="curto" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="largo" />
          <feMerge>
            <feMergeNode in="largo" />
            <feMergeNode in="curto" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* A tinta: máscara de luminância. Fundo sem nada = preto = esconde a Máscara inteira; as gotas são brancas =
            mostram. O pool de círculos começa com r=0 (invisível); src/efeitos/tinta.ts move e redimensiona cada um. */}
        <mask id={tinta} maskUnits="userSpaceOnUse" x="0" y="0" width={LARGURA} height={ALTURA}>
          {/* O fill fica no <g> de fora, e não no das gotas: assim a cor é herdada, e quem reaproveitar as gotas com
              <use> (a máscara sem-tinta, abaixo) pode pintá-las de outra cor. */}
          <g fill="#ffffff">
            <g id={gotas} filter={`url(#${liquido})`}>
              {Array.from({ length: GOTAS }, (_, i) => (
                <circle key={i} data-gota="" cx="0" cy="0" r="0" />
              ))}
            </g>
          </g>
        </mask>

        {/* O negativo da tinta, para a marca: fundo branco (mostra tudo) e as mesmas gotas em preto (esconde onde há
            tinta). <use> desenha uma cópia viva de outro elemento: quando tinta.ts move uma gota, as duas máscaras
            mudam juntas, sem um segundo pool para sincronizar. O fill do <use> é herdado pela cópia. */}
        <mask id={semTinta} maskUnits="userSpaceOnUse" x="0" y="0" width={LARGURA} height={ALTURA}>
          <rect width={LARGURA} height={ALTURA} fill="#ffffff" />
          <use href={`#${gotas}`} fill="#000000" />
        </mask>

        {/* Brilho da marca: neon. Um halo largo e um curto por baixo do traço original. */}
        <filter id={brilhoMarca} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="curto" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="largo" />
          <feMerge>
            <feMergeNode in="largo" />
            <feMergeNode in="curto" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 0. A marca: só onde ainda não há tinta. Cada contorno é desenhado duas vezes: o trilho (fino e fraco, sempre
          aceso) e o pulso (um trecho curto e forte que corre pelo trilho, animado no CSS). pathLength="1000" diz ao
          navegador para medir o caminho como se tivesse 1000 unidades, qualquer que seja o tamanho real: o tracejado
          e a animação usam esses números, sem precisar de getTotalLength() em JS. */}
      <g className="mascara__marca" mask={`url(#${semTinta})`} filter={`url(#${brilhoMarca})`}>
        {[CONTORNO_EXTERNO, CONTORNO_VISOR].map((d) => (
          <g key={d}>
            <path className="mascara__marca-trilho" d={d} />
            <path className="mascara__marca-pulso" d={d} pathLength="1000" />
          </g>
        ))}
      </g>

      {/* Tudo abaixo só aparece onde há tinta. */}
      <g mask={`url(#${tinta})`}>
        {/* 1. A lente, por baixo do PNG. */}
        <g clipPath={`url(#${recorteLente})`}>
          {/* Vidro fumê: o rosto aparece escurecido atrás. */}
          <rect x={LENTE.x} y={LENTE.y} width={LENTE.largura} height={LENTE.altura} fill="#11151b" fillOpacity="0.7" />
          {/* Profundidade: mais escuro ainda longe dos olhos, para a luz ter contra o que brilhar. */}
          <rect x={LENTE.x} y={LENTE.y} width={LENTE.largura} height={LENTE.altura} fill="#000000" fillOpacity="0.75" mask={`url(#${profundidade})`} />
          {/* A matriz inteira, apagada. */}
          <rect x={LENTE.x} y={LENTE.y} width={LENTE.largura} height={LENTE.altura} fill={`url(#${gradeApagada})`} />
          {/* A luz do LED no vidro e nos pontos apagados vizinhos. */}
          <g className="mascara__luz">
            <circle cx={CENTRO_OLHOS.esq.x} cy={CENTRO_OLHOS.esq.y} r="230" fill={`url(#${luz})`} />
            <circle cx={CENTRO_OLHOS.dir.x} cy={CENTRO_OLHOS.dir.y} r="230" fill={`url(#${luz})`} />
          </g>
          {/* Os pontos acesos, com bloom. */}
          <g filter={`url(#${bloom})`}>
            {PONTOS_ACESOS.map(({ x, y }) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={RAIO_PONTO} fill={`url(#${pontoAceso})`} />
            ))}
          </g>
          <rect x={LENTE.x} y={LENTE.y} width={LENTE.largura} height={LENTE.altura} fill={`url(#${reflexo})`} />
        </g>

        {/* 2. O corpo da máscara: a foto. */}
        <image href={mascaraPng} width={LARGURA} height={ALTURA} />

        {/* 3. Luz no corpo: grande e fraca, o reflexo do LED no plástico em volta do visor. */}
        <g className="mascara__luz mascara__luz--corpo" mask={`url(#${silhueta})`}>
          <circle cx={CENTRO_OLHOS.esq.x} cy={CENTRO_OLHOS.esq.y} r="360" fill={`url(#${luz})`} />
          <circle cx={CENTRO_OLHOS.dir.x} cy={CENTRO_OLHOS.dir.y} r="360" fill={`url(#${luz})`} />
        </g>
      </g>

      {/* 4. O código arremessado: por cima de tudo, aceso em verde de terminal, voando para fora da Máscara. text-anchor e
          dominant-baseline centralizam cada caractere no ponto (x, y), em vez de alinhar pela esquerda e pela base.
          src/efeitos/tinta.ts move, embaralha e apaga cada um; vazios, eles não desenham nada. */}
      <g className="mascara__codigo" filter={`url(#${brilhoCodigo})`} textAnchor="middle" dominantBaseline="central">
        {Array.from({ length: RESPINGOS }, (_, i) => (
          <text key={i} data-respingo="" x="0" y="0" />
        ))}
      </g>
    </svg>
  )
}
