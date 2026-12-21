import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { naGrade } from '../efeitos/pixel'
import { Sobre, Stack } from './capitulos'
import { COMPRIMENTO_CARRO } from './corrida/carros'
import { LEITURA, MOLA, RETA_DO_TOPO, margemDaPista, montar, type Geometria } from './corrida/geometria'
import { Pista } from './corrida/pista'
import './curva.css'

/** Quanto do site inteiro (0 a 1) este trecho representa: a Corrida começa daí (INICIO_NO_SITE, em corrida.tsx). */
const FIM_NO_SITE = 0.25

/**
 * Curva: o trecho HORIZONTAL da pista. O Sobre e a Stack ficam lado a lado numa faixa, e o scroll vertical a faz
 * andar para o lado: a página "faz a curva", como no site do Lando Norris.
 *
 * A técnica é o scroll fixado (pinning):
 *   - o trilho (.curva) é alto (o valor mora no CSS). É ele que dá "espaço de rolagem";
 *   - dentro dele, o palco é position: sticky e tem a altura da tela: gruda no topo enquanto o trilho passa;
 *   - dentro do palco, a faixa tem duas telas de largura; o progresso vertical do trilho vira translateX nela.
 *
 * A pista (com os carros) é desenhada DENTRO da faixa, então anda junto com o conteúdo. Ela:
 *   1. nasce no topo do Sobre, no centro (logo abaixo do pé da avenida da Abertura), desvia até a margem esquerda e
 *      desce até o pé do Sobre;
 *   2. vira para a direita e atravessa o Sobre e a Stack;
 *   3. vira para baixo na margem direita da Stack e desce até um carro ALÉM do pé da tela (o palco corta): os carros
 *      saem por baixo, e a Corrida os recebe no topo da Experiência, na mesma margem.
 *
 * O progresso (de 0 a 1) usa offset ['start end', 'end end']: começa quando o topo do trilho aparece no pé da tela.
 * A primeira tela desse percurso é o Sobre SUBINDO (antes de fixar): é aí que os carros fazem a parte 1.
 */
export default function Curva() {
  const trilhoRef = useRef<HTMLElement>(null)
  const palcoRef = useRef<HTMLDivElement>(null)
  const [tela, setTela] = useState({ largura: 0, altura: 0, trilho: 1 })
  const reduzido = useReducedMotion()

  // Mede a tela (o palco) e o trilho. O caminho da pista depende dos dois.
  useLayoutEffect(() => {
    const medir = () => {
      const palco = palcoRef.current
      const trilho = trilhoRef.current
      if (!palco || !trilho) return
      setTela({ largura: palco.clientWidth, altura: palco.clientHeight, trilho: trilho.offsetHeight })
    }
    medir()
    const observador = new ResizeObserver(medir)
    if (palcoRef.current) observador.observe(palcoRef.current)
    return () => observador.disconnect()
  }, [])

  return (
    <section ref={trilhoRef} className="curva">
      <div ref={palcoRef} className="curva__palco">
        {/* key: quando a tela muda de tamanho, o React recria a Faixa. As funções passadas ao useTransform ficam
            presas aos números do render em que foram criadas (closure velha); recriando, elas pegam os novos. */}
        {tela.largura > 0 && (
          <Faixa key={`${tela.largura}x${tela.altura}`} trilho={trilhoRef} tela={tela} reduzido={!!reduzido} />
        )}
      </div>
    </section>
  )
}

/** A faixa que anda para o lado, com os dois Capítulos e a pista. Só existe depois da tela medida. */
function Faixa({
  trilho,
  tela,
  reduzido,
}: {
  trilho: RefObject<HTMLElement | null>
  tela: { largura: number; altura: number; trilho: number }
  reduzido: boolean
}) {
  // O progresso (0 a 1) do trilho, de 'start end' (topo do trilho no pé da tela) a 'end end' (pé no pé). Calculado à
  // mão sobre o scroll suavizado com a MESMA MOLA da Corrida: os dois trechos andam juntos, quadro a quadro.
  const { scrollY } = useScroll()
  const scrollSuave = useSpring(scrollY, MOLA)
  const p = useTransform(scrollSuave, (y) => {
    const el = trilho.current
    if (!el) return 0
    const topo = el.getBoundingClientRect().top + scrollY.get() // topo do trilho na página
    return (y - (topo - tela.altura)) / tela.trilho
  })

  // O ponto em que o palco gruda: depois de uma tela inteira de subida, em fração do trilho.
  const gruda = tela.altura / tela.trilho
  // A largada é dada com o Sobre na metade da subida: os carros não ficam esperando o Sobre grudar.
  const partida = gruda * 0.5
  // Os marcos do roteiro depois de grudar, em fração do trilho (R = o que sobra depois de grudar).
  const R = 1 - gruda
  const fimDescida = gruda + 0.14 * R // 1. desceu pela margem esquerda do Sobre
  const naDivisa = gruda + 0.36 * R // 2. chegou à divisa Sobre | Stack (a faixa andou meia tela)
  const noTopo = gruda + 0.5 * R // 3. subiu pela divisa até o topo
  const naDireita = gruda + 0.82 * R // 4. atravessou o topo da Stack (a faixa andou a tela inteira)
  //                                    5. desce pela margem direita até a linha de leitura, onde a Corrida assume

  // A faixa: parada na descida; anda meia tela até a divisa ficar no meio da tela; parada na subida (as duas metades
  // visíveis); anda o resto pelo topo da Stack.
  const x = useTransform(
    p,
    [fimDescida, naDivisa, noTopo, naDireita],
    [0, -tela.largura / 2, -tela.largura / 2, -tela.largura],
  )

  // O caminho da pista, em coordenadas da faixa (duas telas de largura).
  const L = tela.largura
  const A = tela.altura
  const margem = naGrade(margemDaPista(L))
  const centro = naGrade(L / 2)
  const divisa = naGrade(L)
  // A largada: a pista desce só um pouco do topo do Sobre e vira para a esquerda. Os carros esperam DEITADOS nessa
  // reta (ocupam a altura da pista, não o comprimento deles): a largada toma pouco espaço do Sobre.
  const desvio = naGrade(48)
  const baixo = naGrade(A - 44)
  const topo = RETA_DO_TOPO // a reta do topo da Stack (a Corrida começa nela: o mesmo número)
  // A margem direita da Stack: a MESMA conta da Corrida (naGrade(largura - margem)), mais a tela que a faixa andou.
  // Assim as duas pistas caem na mesma coluna de pixels em qualquer largura.
  const direita = L + naGrade(L - margemDaPista(L))
  const geo: Geometria = useMemo(() => {
    const pontos = [
      { x: centro, y: 0 },
      { x: centro, y: desvio },
      { x: margem, y: desvio },
      { x: margem, y: baixo },
      { x: divisa, y: baixo },
      { x: divisa, y: topo },
      { x: direita, y: topo },
      // Até o pé do palco: dali para baixo, a pista é da Corrida.
      { x: direita, y: A },
    ]
    return { largura: 2 * L, altura: A, ...montar(pontos), curvas: [], entrada: [], saida: [], acima: 0 }
  }, [L, A, centro, margem, desvio, baixo, divisa, topo, direita])

  // Onde cada trecho termina, em comprimento do caminho (s = segmentos: 0 a largada, 1 o desvio, 2 a descida...).
  const fim = (i: number) => geo.segmentos[i].inicio + geo.segmentos[i].comprimento
  // Na largada, o Skyline já está na reta de cima, inteiro: a frente dele fica um carro e um respiro depois da curva.
  // O rival larga à frente (a vantagem dele), na mesma reta.
  const largada = fim(0) + COMPRIMENTO_CARRO + 24
  // A entrega: a frente do Skyline na linha de leitura (LEITURA da tela), descendo a margem direita. É a regra da
  // Corrida; no fim do trilho, quando o palco solta, as duas contas dão o mesmo ponto e a Corrida assume os carros.
  const entrega = fim(5) + A * LEITURA - topo

  // O comprimento percorrido (a frente do Skyline): parado na largada enquanto o Sobre sobe; depois cada trecho anda
  // na sua fatia do scroll. useTransform com duas listas faz a interpolação linear entre os pares.
  const comprimento = useTransform(
    p,
    [0, partida, fimDescida, naDivisa, noTopo, naDireita, 1],
    [largada, largada, fim(2), fim(3), fim(4), fim(5), entrega],
  )

  return (
    <motion.div className="curva__faixa" style={{ x }}>
      {/* O respiro do topo de cada painel, do tamanho da pista que passa ali (calculado aqui, junto do caminho, para
          nunca desalinhar): no Sobre, o desvio da largada; na Stack, a reta do topo. */}
      <div className="curva__painel" style={{ '--respiro': `${desvio + 40}px` } as CSSProperties}>
        <Sobre />
      </div>
      <div className="curva__painel" style={{ '--respiro': `${topo + 40}px` } as CSSProperties}>
        <Stack />
      </div>
      <svg
        className="curva__pista"
        width={geo.largura}
        height={geo.altura}
        viewBox={`0 0 ${geo.largura} ${geo.altura}`}
        aria-hidden="true"
      >
        {/* Este trecho é o começo do site (0 a FIM_NO_SITE) e começa na largada quadriculada. */}
        <Pista
          geo={geo}
          comprimento={comprimento}
          estatico={reduzido}
          noSite={(c) => FIM_NO_SITE * Math.min(1, c / geo.total)}
          largada
          ate={entrega}
        />
      </svg>
    </motion.div>
  )
}
