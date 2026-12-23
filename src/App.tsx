import { MotionConfig } from 'motion/react'
import Abertura from './components/abertura'
import Curva from './components/curva'
import Corrida from './components/corrida/corrida'
import { Contato, Experiencia, Formacao, Obras } from './components/capitulos'

/**
 * A Narrativa: os 7 Capítulos, na ordem em que a rolagem os conta.
 * MotionConfig reducedMotion="user": se o sistema pede menos movimento, o Motion corta sozinho as animações de
 * transform em todo o site. É a "fonte única" de movimento reduzido que o ADR 0001 pede, do lado do Motion.
 */
function App() {
  return (
    <MotionConfig reducedMotion="user">
      <main>
        {/* O percurso da pista: a Abertura desce na vertical; o Sobre e a Stack fazem a curva na horizontal; da
            Experiência ao Contato, a pista volta a descer, em zigue-zague, até a bandeira de chegada. */}
        <Abertura />
        <Curva />
        <Corrida>
          <Experiencia />
          <Obras />
          <Formacao />
          <Contato />
        </Corrida>
      </main>
    </MotionConfig>
  )
}

export default App
