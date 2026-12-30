/**
 * Os recursos de animação do Motion (variantes, animate, whileInView, hover...), num arquivo à parte. O LazyMotion do
 * App os importa sob demanda (import dinâmico): o JS da primeira tela leva só os componentes leves (m.div), e este
 * pacote chega logo depois, num arquivo próprio. domAnimation basta: o site não usa arrastar nem animação de layout
 * (que pediriam o domMax, maior).
 */
export { domAnimation as default } from 'motion/react'
