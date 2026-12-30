import Curva from './components/curva'
import Corrida from './components/corrida/corrida'
import { Contato, Experiencia, Formacao, Obras } from './components/capitulos'

/**
 * Tudo o que vem depois da Abertura: a Curva (Sobre e Stack) e a Corrida (Experiência ao Contato). Fica num arquivo
 * separado para o Vite gerar um pedaço de JS próprio (code splitting), baixado logo depois do primeiro. Assim o JS da
 * primeira tela leva só a Abertura, e o retrato aparece antes.
 */
export default function Resto() {
  return (
    <>
      <Curva />
      <Corrida>
        <Experiencia />
        <Obras />
        <Formacao />
        <Contato />
      </Corrida>
    </>
  )
}
