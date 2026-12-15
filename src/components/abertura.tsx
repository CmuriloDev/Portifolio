import { useEffect, useRef } from 'react'
import foto from '../../photos/foto-portifolio.png'
import Mascara from './mascara'
import { criarTinta } from '../efeitos/tinta'
import './abertura.css'

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * Três camadas empilhadas (de trás para a frente):
 *   1. o nome gigante, ao fundo;
 *   2. o retrato, por cima do nome: a foto (o PNG é transparente, então o nome aparece em volta da silhueta) e,
 *      por cima dela, a Máscara, que só aparece onde o ponteiro passa (efeito tinta);
 *   3. a apresentação e a dica de rolagem, por cima de tudo.
 */
export default function Abertura() {
  const retratoRef = useRef<HTMLDivElement>(null)
  const mascaraRef = useRef<SVGSVGElement>(null)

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
      <h1 className="abertura__nome">
        Carlos <br /> Murilo
      </h1>

      <div ref={retratoRef} className="abertura__retrato">
        <img className="abertura__foto" src={foto} alt="Foto de Carlos Murilo, de terno e gravata azul" />
        <Mascara ref={mascaraRef} />
      </div>

      <p className="abertura__apresentacao">
        Desenvolvedor full-stack. Criei o Hypi, um SaaS com mais de 600 usuários.
      </p>

      <span className="abertura__rolar" aria-hidden="true">
        role para baixo ↓
      </span>
    </section>
  )
}
