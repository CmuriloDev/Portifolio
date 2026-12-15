import { useEffect, useRef } from 'react'
import foto from '../../photos/foto-portifolio.png'
import Mascara from './mascara'
import { criarTinta } from '../efeitos/tinta'
// Importar o CSS do pacote registra o @font-face da Orbitron; o Vite copia os arquivos da fonte para o build.
import '@fontsource-variable/orbitron'
import './abertura.css'

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * Camadas empilhadas (de trás para a frente):
 *   1. o retrato: a foto e, por cima dela, a Máscara, que só aparece onde o ponteiro passa (efeito tinta);
 *   2. o topo (nome + apresentação, no canto superior esquerdo) e a dica de rolagem, por cima de tudo.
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
      {/* Teste: o nome saiu do fundo e foi para o canto, como título, com a apresentação logo abaixo. */}
      <header className="abertura__topo">
        <h1 className="abertura__nome">Carlos Murilo</h1>
        <p className="abertura__apresentacao">
          Desenvolvedor full-stack
        </p>
      </header>

      <div ref={retratoRef} className="abertura__retrato">
        <img className="abertura__foto" src={foto} alt="Foto de Carlos Murilo, de terno e gravata azul" />
        <Mascara ref={mascaraRef} />
      </div>

      <span className="abertura__rolar" aria-hidden="true">
        role para baixo ↓
      </span>
    </section>
  )
}
