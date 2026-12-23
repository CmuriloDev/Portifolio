/**
 * O tamanho do pixel do tema: cada pixel da pixel art (pista, bandeira) vale PX × PX px na tela.
 * Um lugar só, para pista e bandeira terem os pixels do mesmo tamanho.
 */
export const PX = 4

/** Alinha um valor à grade de pixels, no CENTRO da célula (k·PX + PX/2): um traço de 1 pixel centrado ali cobre
 *  exatamente uma célula, sem cair entre duas. */
export const naGrade = (v: number) => Math.floor(v / PX) * PX + PX / 2
