import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import { sobre, type Area } from '../dados/curriculo'
import fotoPerfil from '../../photos/sobre-perfil.webp'
import { Capitulo } from './capitulos'
import { grupo, item } from './variantes'
import { Carroceria, Motor, Roda, Visao } from './desenhos'
import './sobre.css'

/**
 * Sobre — o Capítulo 02, como uma folha técnica (a tela de telemetria de uma equipe de corrida):
 *   - à esquerda, a declaração, a foto enquadrada por marcas de canto e a ficha do perfil;
 *   - à direita, as quatro áreas de atuação, cada uma um módulo numerado com um desenho próprio (desenhos.tsx), que
 *     se anima sozinho em ciclo, e o que eu faço nela.
 *
 * Os elementos com `variants={item}` entram em cascata quando o Capítulo aparece (o estado 'visivel' desce do
 * Capitulo para todos os filhos motion que conhecem o nome; veja variantes.ts).
 *
 * As ferramentas em detalhe não ficam aqui: o Sobre diz o que eu faço; a Stack, logo depois, com o quê.
 */
/** "01": o índice com dois dígitos, como nos mostradores de telemetria. */
const doisDigitos = (n: number) => String(n).padStart(2, '0')

/** Qual componente desenha cada área (o nome vem do curriculo.ts). */
const DESENHO = { carroceria: Carroceria, motor: Motor, visao: Visao, roda: Roda }

/** O ciclo automático dos desenhos: ligado por LIGADO_MS, desligado por DESLIGADO_MS, e de novo. O primeiro módulo
 *  liga logo; cada um dos seguintes, DEFASAGEM_MS depois do anterior, para não piscarem todos juntos. */
const LIGADO_MS = 4500
const DESLIGADO_MS = 1800
const DEFASAGEM_MS = 700
/** Desenhos que não ciclam: o motor fica sempre rodando (parar os pistões a cada ciclo pareceria o motor engasgando)
 *  e a carroceria já vai e volta sozinha. */
const CONTINUOS = new Set<Area['desenho']>(['motor', 'carroceria'])

/**
 * Um módulo: o desenho, o cabeçalho e o texto. O desenho fica ativo sozinho, num ciclo que só roda com o módulo na
 * tela (useInView). O mouse em cima o mantém ligado. Com movimento reduzido, nada cicla: o desenho já aparece no
 * estado final, parado.
 */
function Modulo({ area, indice }: { area: Area; indice: number }) {
  const ref = useRef<HTMLElement>(null)
  const naTela = useInView(ref, { amount: 0.4 })
  const reduzido = useReducedMotion()
  const [ciclo, setCiclo] = useState(false)
  const [mouse, setMouse] = useState(false)
  const continuo = CONTINUOS.has(area.desenho)

  // O ciclo: um setTimeout que se reagenda alternando ligado/desligado. A limpeza do useEffect cancela o próximo
  // passo quando o módulo sai da tela (ou o componente desmonta), e o desenho volta ao estado parado.
  useEffect(() => {
    if (!naTela || reduzido || continuo) return
    let ligado = false
    let espera = window.setTimeout(function passo() {
      ligado = !ligado
      setCiclo(ligado)
      espera = window.setTimeout(passo, ligado ? LIGADO_MS : DESLIGADO_MS)
    }, 300 + indice * DEFASAGEM_MS)
    return () => {
      window.clearTimeout(espera)
      setCiclo(false)
    }
  }, [naTela, reduzido, continuo, indice])

  const ativo = !!reduzido || mouse || (naTela && (continuo || ciclo))
  const Desenho = DESENHO[area.desenho]
  return (
    <motion.section
      ref={ref}
      className="modulo"
      variants={item}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setMouse(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setMouse(false)}
    >
      <div className="modulo__desenho">
        <Desenho ativo={ativo} />
      </div>
      <header className="modulo__cabeca">
        <span className="modulo__indice">{doisDigitos(indice + 1)}</span>
        <h3 className="modulo__titulo">{area.titulo}</h3>
      </header>
      <p className="modulo__texto">{area.texto}</p>
    </motion.section>
  )
}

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
              <img src={fotoPerfil} alt="Carlos Murilo de terno, sentado à mesa de trabalho" loading="lazy" />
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
            <Modulo key={area.titulo} area={area} indice={i} />
          ))}
        </div>
      </motion.div>
    </Capitulo>
  )
}
