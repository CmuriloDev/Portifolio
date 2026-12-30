import { lazy, Suspense } from 'react'
import { LazyMotion, MotionConfig } from 'motion/react'
import Abertura from './components/abertura'

/**
 * O resto do site, carregado depois (lazy): import() dinâmico vira um arquivo de JS separado no build, que só é
 * baixado quando o React tenta mostrar o componente. Como ele está logo abaixo da Abertura, o pedido sai assim que
 * a primeira tela monta, mas sem atrasar o primeiro JS (e o retrato que depende dele).
 */
const Resto = lazy(() => import('./resto'))

/** Os recursos de animação, também sob demanda (veja recursos-de-animacao.ts). */
const recursos = () => import('./recursos-de-animacao').then((r) => r.default)

/**
 * A Narrativa: os 7 Capítulos, na ordem em que a rolagem os conta.
 * MotionConfig reducedMotion="user": se o sistema pede menos movimento, o Motion corta sozinho as animações de
 * transform em todo o site. É a "fonte única" de movimento reduzido que o ADR 0001 pede, do lado do Motion.
 */
function App() {
  return (
    <MotionConfig reducedMotion="user">
      {/* LazyMotion: os componentes m.* do site inteiro pegam os recursos daqui, quando chegarem. strict avisa (no
          desenvolvimento) se algum motion.* completo escapar, o que traria a biblioteca inteira de volta. */}
      <LazyMotion features={recursos} strict>
      <main>
        {/* O percurso da pista: a Abertura desce na vertical; o Sobre e a Stack fazem a curva na horizontal; da
            Experiência ao Contato, a pista volta a descer, em zigue-zague, até a bandeira de chegada. */}
        <Abertura />
        {/* Suspense: enquanto o pedaço do resto chega, não mostra nada (fallback null). Ninguém alcança o Sobre antes:
            a Abertura tem três telas de rolagem. */}
        <Suspense fallback={null}>
          <Resto />
        </Suspense>
      </main>
      </LazyMotion>
    </MotionConfig>
  )
}

export default App
