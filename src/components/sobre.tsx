import { motion } from 'motion/react'
import { sobre } from '../dados/curriculo'
import fotoPerfil from '../../photos/sobre-piloto.webp'
import { Capitulo } from './capitulos'
import { grupo, item } from './variantes'
import './sobre.css'

/**
 * Sobre — o Capítulo 02, como uma folha técnica (a tela de telemetria de uma equipe de corrida):
 *   - à esquerda, a declaração, a foto enquadrada por marcas de canto e a ficha do perfil;
 *   - à direita, as quatro áreas de atuação, cada uma um módulo numerado com o que eu faço nela.
 *
 * Os elementos com `variants={item}` entram em cascata quando o Capítulo aparece (o estado 'visivel' desce do
 * Capitulo para todos os filhos motion que conhecem o nome; veja variantes.ts).
 *
 * As ferramentas em detalhe não ficam aqui: o Sobre diz o que eu faço; a Stack, logo depois, com o quê.
 */
/** "01": o índice com dois dígitos, como nos mostradores de telemetria. */
const doisDigitos = (n: number) => String(n).padStart(2, '0')

export default function Sobre() {
  return (
    <Capitulo id="sobre" numero="02" titulo="Sobre">
      <motion.div className="sobre" variants={grupo}>
        <div className="sobre__perfil">
          <motion.p className="sobre__frase" variants={item}>
            {sobre.frase}
          </motion.p>

          <motion.figure className="sobre__foto" variants={item}>
            <div className="sobre__visor">
              <img src={fotoPerfil} alt="Carlos Murilo de capacete, ao volante, à noite" loading="lazy" />
            </div>
            {/* A ficha: uma lista de definições (<dl>: termo <dt> e valor <dd>), a forma semântica de "rótulo: valor". */}
            <dl className="sobre__ficha">
              {sobre.perfil.map((f) => (
                <div key={f.rotulo}>
                  <dt>{f.rotulo}</dt>
                  <dd>{f.valor}</dd>
                </div>
              ))}
            </dl>
          </motion.figure>
        </div>

        <div className="sobre__areas">
          {sobre.areas.map((area, i) => (
            <motion.section key={area.titulo} className="modulo" variants={item}>
              <header className="modulo__cabeca">
                <span className="modulo__indice">{doisDigitos(i + 1)}</span>
                <h3 className="modulo__titulo">{area.titulo}</h3>
              </header>
              <p className="modulo__texto">{area.texto}</p>
            </motion.section>
          ))}
        </div>
      </motion.div>
    </Capitulo>
  )
}
