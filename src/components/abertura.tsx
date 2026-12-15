import foto from '../../photos/foto-portifolio.png'
import Mascara from './mascara'
import './abertura.css'

/**
 * Abertura — o primeiro Capítulo da Narrativa.
 *
 * Três camadas empilhadas (de trás para a frente):
 *   1. o nome gigante, ao fundo;
 *   2. o retrato, por cima do nome: a foto (o PNG é transparente, então o nome aparece em volta da silhueta) e,
 *      por cima dela, a Máscara, que só aparece quando o mouse passa no retrato (só CSS, :hover);
 *   3. a apresentação e a dica de rolagem, por cima de tudo.
 */
export default function Abertura() {
  return (
    <section className="abertura" id="abertura">
      <h1 className="abertura__nome">
        Carlos <br /> Murilo
      </h1>

      <div className="abertura__retrato">
        <img className="abertura__foto" src={foto} alt="Foto de Carlos Murilo, de terno e gravata azul" />
        <Mascara />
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
