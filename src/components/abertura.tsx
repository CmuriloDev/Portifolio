import { useEffect, useRef, type CSSProperties } from 'react'
import foto from '../../photos/foto-portifolio.png'
import Mascara from './mascara'
import Construindo from './construindo'
import { criarTinta } from '../efeitos/tinta'
import { criarCenario } from '../efeitos/cenario'
import { adicionar, remover } from '../lib/scheduler'
import './abertura.css'

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * Camadas empilhadas (de trás para a frente):
 *   0. o cenário: uma avenida em pseudo-3D pixelado, com a cidade no horizonte (src/efeitos/cenario.ts), e o
 *      semáforo de largada (só CSS);
 *   1. o retrato: a foto e, por cima dela, a Máscara, que só aparece onde o ponteiro passa (efeito tinta);
 *   2. o topo (nome + apresentação, no canto superior esquerdo) e a dica de rolagem, por cima de tudo.
 */
export default function Abertura() {
  const retratoRef = useRef<HTMLDivElement>(null)
  const mascaraRef = useRef<SVGSVGElement>(null)
  const cenarioRef = useRef<HTMLCanvasElement>(null)

  // O cenário: uma ilha rAF no scheduler, ligada só enquanto a Abertura está na tela (IntersectionObserver).
  // Com movimento reduzido, ele é pintado uma vez, parado, e nunca entra no laço.
  useEffect(() => {
    const canvas = cenarioRef.current
    if (!canvas) return
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
    const cenario = criarCenario(canvas, parado)
    if (parado) {
      cenario.start()
      return () => cenario.stop()
    }
    const observador = new IntersectionObserver(([e]) => (e.isIntersecting ? adicionar(cenario) : remover(cenario)))
    observador.observe(canvas)
    return () => {
      observador.disconnect()
      remover(cenario)
    }
  }, [])

  // useEffect roda depois que o React montou o DOM: só aí os refs apontam para os elementos de verdade.
  useEffect(() => {
    const retrato = retratoRef.current
    const mascara = mascaraRef.current
    if (!retrato || !mascara) return

    const tinta = criarTinta(mascara)
    retrato.addEventListener('pointerenter', tinta.entrar)
    retrato.addEventListener('pointerleave', tinta.sair)

    // A limpeza: roda quando a Abertura sai da tela, para nada ficar rodando sem dono.
    return () => {
      retrato.removeEventListener('pointerenter', tinta.entrar)
      retrato.removeEventListener('pointerleave', tinta.sair)
      tinta.destruir()
    }
  }, [])

  return (
    <section className="abertura" id="abertura">
      {/* O cenário em pseudo-3D pixelado, ocupando o fundo inteiro. Só decoração. */}
      <canvas ref={cenarioRef} className="abertura__cenario" aria-hidden="true" />

      {/* O semáforo de largada: 5 luzes que acendem vermelhas uma a uma e depois ficam verdes. A sequência é uma
          animação CSS com atraso por luz (--i). */}
      <div className="abertura__semaforo" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="abertura__luz" style={{ '--i': i } as CSSProperties} />
        ))}
      </div>

      {/* Teste: o nome saiu do fundo e foi para o canto, como título, com a apresentação logo abaixo. */}
      <header className="abertura__topo">
        <h1 className="abertura__nome">Carlos Murilo</h1>
        <p className="abertura__apresentacao">
          Desenvolvedor Full-Stack e AI Engineer
        </p>
      </header>

      <div ref={retratoRef} className="abertura__retrato">
        <img className="abertura__foto" src={foto} alt="Foto de Carlos Murilo, de terno e gravata azul" />
        <Mascara ref={mascaraRef} />
      </div>

      <Construindo />

      <span className="abertura__rolar" aria-hidden="true">
        ▶ role para largar
      </span>
    </section>
  )
}
