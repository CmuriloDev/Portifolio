/** A altura do mastro e o tamanho do pano, em px. */
const MASTRO = 64
const PANO = { largura: 44, altura: 30 }

/**
 * A bandeira quadriculada de chegada: um mastro fincado na beirada da pista e o pano no alto dele. Vetorial e parada.
 *
 * O pano é um <path> com a borda de cima e a de baixo em curva (Q, a curva quadrática: um ponto de controle puxa a
 * linha), como um tecido ondulado pelo vento, e é preenchido com o mesmo padrão xadrez das linhas de largada e
 * chegada (#pista-xadrez, definido na Pista). scale(sentido): se o carro chega da direita, a bandeira é espelhada.
 */
export function BandeiraDeChegada({ x, y, sentido }: { x: number; y: number; sentido: number }) {
  const { largura: L, altura: A } = PANO
  const pano = `M0 0 Q${L / 2} -8 ${L} 0 L${L} ${A} Q${L / 2} ${A - 8} 0 ${A} Z`
  return (
    <g className="bandeira" transform={`translate(${x} ${y}) scale(${sentido} 1)`}>
      <line className="bandeira__mastro" x1={0} y1={0} x2={0} y2={-MASTRO} />
      <path d={pano} transform={`translate(1 ${-MASTRO})`} fill="url(#pista-xadrez)" stroke="#16181c" strokeWidth={1} />
    </g>
  )
}
