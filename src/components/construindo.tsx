import logoHypi from '../../photos/hypi-logo.jpeg'
import './construindo.css'

const URL_HYPI = 'https://www.hypi.com.br/'

/**
 * Agora construindo: o card do canto inferior esquerdo da Abertura, o equivalente ao "Próximas corridas" do Lando
 * Norris. Diz que a carreira está acontecendo agora, e não que é um currículo parado.
 *
 * A logo do Hypi é uma moeda girando em 3D: duas faces (frente e verso) de costas uma para a outra, dentro de um
 * elemento que gira 360° no eixo Y.
 */
export default function Construindo() {
  return (
    <aside className="construindo" aria-label="Agora construindo">
      <span className="construindo__rotulo">Agora construindo</span>

      {/* A moeda é um link para o Hypi. target="_blank" abre numa nova aba, para o visitante não perder o portfólio;
          rel="noopener noreferrer" impede a aba nova de controlar esta (window.opener) e de saber de onde veio.
          aria-label dá ao link um nome falado, já que as imagens dentro dele são decorativas (alt=""). */}
      <a
        className="construindo__link"
        href={URL_HYPI}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Abrir o Hypi (abre em nova aba)"
      >
        <div className="construindo__moeda">
          <img className="construindo__face" src={logoHypi} alt="" />
          <img className="construindo__face construindo__face--verso" src={logoHypi} alt="" />
        </div>
        {/* O balão: fica fora da moeda (senão giraria junto) e escondido até o hover ou o foco do teclado. */}
        <span className="construindo__balao" aria-hidden="true">
          www.hypi.com.br
        </span>
      </a>

      <p className="construindo__produto">
        <strong>Hypi</strong>
        <span>600+ usuários</span>
      </p>
    </aside>
  )
}
