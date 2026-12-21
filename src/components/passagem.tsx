import { useRef } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'motion/react'
import Abertura from './abertura'
import { Sobre } from './capitulos'
import './passagem.css'

/**
 * Passagem: a transição da Abertura para o Sobre, guiada pelo scroll (scrollytelling).
 *
 * O truque é "scroll fixado" (pinning):
 *   - o trilho (.passagem) é alto: 660svh (o valor mora no CSS). É ele que dá "espaço de rolagem" para a animação acontecer;
 *   - dentro dele, o palco (.passagem__palco) é position: sticky e tem 100svh: ele gruda no topo da tela enquanto o
 *     trilho passa. Quem rola não vê a página subir: vê o palco ficar parado e o conteúdo dele se mover;
 *   - useScroll mede quanto do trilho já foi rolado (0 → 1) e useTransform converte esse número em movimento.
 *
 * Roteiro (fatias do progresso):
 *   0.00 – 0.22  a Abertura "desce": encolhe, ganha cantos arredondados e afunda, como um cartão sendo puxado;
 *   0.22 – 0.59  a esteira arrasta tudo para a esquerda: a Abertura sai por um lado e o Sobre entra pelo outro;
 *   0.53 – 0.64  o Sobre cresce até ocupar a tela inteira;
 *   0.64 – 1.00  a TRAVA: nada se move. O palco continua grudado e o Sobre fica parado, inteiro e centralizado,
 *                enquanto o visitante lê. Só depois desse platô o sticky solta e a página segue.
 *
 * ADR 0001: a Abertura tem ilhas rAF dentro dela (a tinta da Máscara). O Motion só anima o CONTÊINER de fora
 * (.passagem__cartao), nunca um elemento lá dentro, então ninguém disputa o transform.
 */
export default function Passagem() {
  const trilhoRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: trilhoRef, offset: ['start start', 'end end'] })

  // useSpring põe uma mola entre o scroll e a animação: a roda do mouse anda aos trancos, a mola suaviza e dá
  // aquela sensação de "peso" do site do Lando.
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 })

  // Fase 1: a Abertura desce.
  const aberturaEscala = useTransform(p, [0, 0.22], [1, 0.82])
  const aberturaY = useTransform(p, [0, 0.22], ['0svh', '6svh'])
  const aberturaRaio = useTransform(p, [0, 0.22], [0, 32])
  const aberturaGiro = useTransform(p, [0.22, 0.59], [0, -4])

  // Fase 2: a esteira anda uma tela para a esquerda.
  const esteiraX = useTransform(p, [0.22, 0.59], ['0vw', '-100vw'])

  // Fase 3: o Sobre chega pequeno e inclinado, e assenta.
  const sobreEscala = useTransform(p, [0.22, 0.53, 0.64], [0.82, 0.82, 1])
  const sobreRaio = useTransform(p, [0.53, 0.64], [32, 0])
  const sobreGiro = useTransform(p, [0.22, 0.59], [4, 0])

  // O fundo atrás dos cartões: um texto gigante que corre no sentido contrário (parallax), para dar profundidade.
  const fundoX = useTransform(p, [0, 0.64], ['10%', '-60%'])

  return (
    <div ref={trilhoRef} className="passagem">
      {/* Ímãs de scroll (ver scroll-snap em passagem.css): pontos invisíveis no trilho onde a rolagem "assenta".
          O segundo cai no meio da trava: quem chega no Sobre é puxado para a posição em que ele está inteiro. */}
      <span className="passagem__ima" style={{ top: 0 }} aria-hidden="true" />
      <span className="passagem__ima passagem__ima--sobre" aria-hidden="true" />
      <div className="passagem__palco">
        <motion.span className="passagem__fundo" style={{ x: fundoX }} aria-hidden="true">
          full stack · full stack · full stack
        </motion.span>

        <motion.div className="passagem__esteira" style={{ x: esteiraX }}>
          <motion.div
            className="passagem__cartao"
            style={{ scale: aberturaEscala, y: aberturaY, borderRadius: aberturaRaio, rotate: aberturaGiro }}
          >
            <Abertura />
          </motion.div>

          <motion.div
            className="passagem__cartao passagem__cartao--sobre"
            style={{ scale: sobreEscala, borderRadius: sobreRaio, rotate: sobreGiro }}
          >
            <Sobre />
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}
