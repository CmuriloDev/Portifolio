import foto from '../../photos/foto-portifolio.png'
import './abertura.css'

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * Três camadas empilhadas (de trás para a frente):
 *   1. o nome gigante, ao fundo;
 *   2. a foto, por cima do nome (o PNG é transparente, então o nome aparece em volta da silhueta);
 *   3. a apresentação e a dica de rolagem, por cima de tudo.
 *
 * Por enquanto é só a composição estática: as animações entram depois que o layout estiver certo.
 */
export default function Abertura() {
  return (
    <section className="abertura" id="abertura">
      <h1 className="abertura__nome">
        Carlos <br /> Murilo
      </h1>

      <img className="abertura__foto" src={foto} alt="Foto de Carlos Murilo, de terno e gravata azul" />

      <p className="abertura__apresentacao">
        Desenvolvedor full-stack. Criei o Hypi, um SaaS com mais de 600 usuários.
      </p>

      <span className="abertura__rolar" aria-hidden="true">
        role para baixo ↓
      </span>
    </section>
  )
}
