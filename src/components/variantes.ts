import type { Variants } from 'motion/react'

// ---------- Variants: "estados com nome" que o Motion anima ----------
// Um variant é um objeto { nomeDoEstado: valores }. O pai diz "vá para 'visivel'" e todos os filhos motion que
// conhecem esse nome vão junto. staggerChildren atrasa cada filho um pouco mais que o anterior: o efeito cascata.

export const grupo: Variants = {
  oculto: {},
  visivel: { transition: { staggerChildren: 0.09, delayChildren: 0.15 } },
}

export const item: Variants = {
  oculto: { opacity: 0, y: 40 },
  visivel: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } },
}
