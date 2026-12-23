import { useEffect, useRef } from 'react'
import { animate, useInView, useReducedMotion } from 'motion/react'

/**
 * Contador: anima o número de 0 até o valor quando entra na tela ("600+" conta 0 → 600 e mantém o "+").
 * animate(de, para, { onUpdate }) é o Motion animando um número solto, não um elemento: a cada quadro ele nos entrega
 * o valor e nós escrevemos o texto. Valores sem número (ex.: "NDVI") aparecem como estão.
 */
export default function Contador({ valor, duracao = 1.6 }: { valor: string; duracao?: number }) {
  const ref = useRef<HTMLElement>(null)
  const naTela = useInView(ref, { once: true, amount: 0.6 })
  const reduzido = useReducedMotion()
  const partes = /^(-?)(\d+)(.*)$/.exec(valor)

  useEffect(() => {
    const el = ref.current
    if (!el || !partes || !naTela || reduzido) return
    const [, sinal, numero, sufixo] = partes
    const controle = animate(0, Number(numero), {
      duration: duracao,
      ease: 'easeOut',
      onUpdate: (v) => (el.textContent = `${sinal}${Math.round(v)}${sufixo}`),
    })
    return () => controle.stop()
  }, [naTela, reduzido]) // eslint-disable-line react-hooks/exhaustive-deps

  // Antes de animar, mostra 0 (com sinal e sufixo); com movimento reduzido, já mostra o valor final.
  const inicial = partes && !reduzido ? `${partes[1]}0${partes[3]}` : valor
  return <strong ref={ref}>{inicial}</strong>
}
