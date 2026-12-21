import { MotionConfig } from 'motion/react'
import Passagem from './components/passagem'
import RastroDeLuz from './components/rastro-de-luz'
import { Contato, Experiencia, Formacao, Obras, Stack } from './components/capitulos'

/**
 * A Narrativa: os 7 Capítulos, na ordem em que a rolagem os conta.
 * MotionConfig reducedMotion="user": se o sistema pede menos movimento, o Motion corta sozinho as animações de
 * transform em todo o site. É a "fonte única" de movimento reduzido que o ADR 0001 pede, do lado do Motion.
 */
function App() {
  return (
    <MotionConfig reducedMotion="user">
      <main>
        {/* Abertura e Sobre moram dentro da Passagem: o scroll leva de um ao outro arrastando para o lado. */}
        <Passagem />
        {/* Do Stack ao Contato, uma moto de luz corre pela página e liga um Capítulo ao outro. */}
        <RastroDeLuz>
          <Stack />
          <Experiencia />
          <Obras />
          <Formacao />
          <Contato />
        </RastroDeLuz>
      </main>
    </MotionConfig>
  )
}

export default App
