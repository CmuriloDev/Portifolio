import { useEffect, useRef } from 'react'
import foto from '../../photos/foto-portifolio.png'
import Mascara from './mascara'
import Construindo from './construindo'
import { criarTinta } from '../efeitos/tinta'
import { criarRastros, MOTOS, SEGMENTOS } from '../efeitos/rastros'
// Importar o CSS do pacote registra o @font-face da Orbitron; o Vite copia os arquivos da fonte para o build.
import '@fontsource-variable/orbitron'
import './abertura.css'

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * Camadas empilhadas (de trás para a frente):
 *   0. a grade: o chão da Grid do TRON, animado, ao fundo, com motos de luz passando de vez em quando;
 *   1. o retrato: a foto e, por cima dela, a Máscara, que só aparece onde o ponteiro passa (efeito tinta);
 *   2. o topo (nome + apresentação, no canto superior esquerdo) e a dica de rolagem, por cima de tudo.
 */
export default function Abertura() {
  const retratoRef = useRef<HTMLDivElement>(null)
  const mascaraRef = useRef<SVGSVGElement>(null)
  const chaoRef = useRef<HTMLDivElement>(null)
  const rastrosRef = useRef<SVGSVGElement>(null)

  // As motos de luz. matchMedia lê a mesma preferência que o @media do CSS: quem pediu menos movimento não as vê.
  useEffect(() => {
    const chao = chaoRef.current
    const rastros = rastrosRef.current
    if (!chao || !rastros) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    return criarRastros(rastros, chao)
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
      {/* O fundo: o chão da Grid do TRON, deslizando devagar na direção de quem olha. Só decoração. */}
      <div className="abertura__grade" aria-hidden="true">
        <div ref={chaoRef} className="abertura__chao" />
        {/* As motos de luz: um plano deitado igual ao chão, com um pool fixo de linhas que src/efeitos/rastros.ts move. */}
        <svg ref={rastrosRef} className="abertura__rastros">
          {Array.from({ length: MOTOS * SEGMENTOS }, (_, i) => (
            <line key={i} data-rastro="" opacity="0" />
          ))}
        </svg>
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
        role para baixo ↓
      </span>
    </section>
  )
}
