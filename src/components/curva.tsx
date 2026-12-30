import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { naGrade } from '../efeitos/pixel'
import { Stack } from './capitulos'
import Sobre from './sobre'
import { COMPRIMENTO_CARRO } from './corrida/carros'
import { CALCADA, LARGURA_PISTA, RETA_DO_TOPO, ajustarPistaParaTela, margemDaPista, montar, type Geometria } from './corrida/geometria'
import { Pista } from './corrida/pista'
import './curva.css'

/** Quanto do site inteiro (0 a 1) este trecho representa: a Corrida começa daí (INICIO_NO_SITE, em corrida.tsx). */
const FIM_NO_SITE = 0.25

/** Quantas telas de rolagem a faixa fica PARADA na Stack, no fim do trilho: é nelas que a rolagem troca o card da
 *  Stack (um grupo de ferramentas por etapa). O CSS lê o mesmo número (--parada) para a altura do trilho. */
const PARADA = 3.5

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
 *   1. nasce no topo do Sobre, no centro, desvia até a margem esquerda e desce até o pé do Sobre;
 *   2. vira para a direita e atravessa o Sobre até a divisa com a Stack;
 *   3. sobe pela divisa, atravessa o topo da Stack e desce pela margem direita até o pé da tela.
 *
 * A faixa NUNCA para: do momento em que o palco gruda até o fim do trilho, ela anda em velocidade constante. Quem se
 * adapta são os carros, que andam mais rápido que a tela nas retas verticais para continuarem visíveis. A descida do
 * passo 1 acontece antes de grudar, com o Sobre ainda subindo. No fim do trilho os carros estão na quina de cima à
 * direita, e a Corrida os assume dali (veja RETA_DA_TROCA em geometria.ts).
 *
 * O progresso (de 0 a 1) vai de 'start end' a 'end end': começa quando o topo do trilho aparece no pé da tela.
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
    // O trilho também: no celular ele cresce com a fase de leitura do Sobre (--leitura).
    if (trilhoRef.current) observador.observe(trilhoRef.current)
    return () => observador.disconnect()
  }, [])

  return (
    <section ref={trilhoRef} className="curva" style={{ '--parada': PARADA } as CSSProperties}>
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
  // O progresso (0 a 1) do trilho, de 'start end' (topo do trilho no pé da tela) a 'end end' (pé no pé), do scroll
  // REAL, sem mola, para a faixa E para os carros. O palco fixado (sticky) e a página são movidos pelo navegador na
  // hora; se a faixa ou os carros seguissem um scroll suavizado (atrasado), rolando rápido eles ficariam fora de
  // sincronia com o layout: a faixa deslizava depois de soltar, e na troca com a Corrida os carros pulavam de uma
  // quina para a outra. A suavidade da rolagem fica com o navegador (rolagem suave), que já a faz antes de nós.
  const { scrollY } = useScroll()
  const progresso = (y: number) => {
    const el = trilho.current
    if (!el) return 0
    const topo = el.getBoundingClientRect().top + scrollY.get() // topo do trilho na página
    return (y - (topo - tela.altura)) / tela.trilho
  }
  const p = useTransform(scrollY, progresso)

  // O ponto em que o palco gruda: depois de uma tela inteira de subida, em fração do trilho.
  const gruda = tela.altura / tela.trilho

  // A fase de leitura (celular): quanto o Sobre passa da altura da tela, medido no próprio capítulo. Esse tanto vira
  // rolagem a mais no trilho (--leitura, no CSS) e, logo depois de grudar, o conteúdo sobe esse tanto (yLeitura)
  // antes de a faixa andar. No desktop o capítulo tem a altura da tela: excesso 0, nada muda.
  const painelSobre = useRef<HTMLDivElement>(null)
  const [excesso, setExcesso] = useState(0)
  useLayoutEffect(() => {
    const cap = painelSobre.current?.querySelector<HTMLElement>('.capitulo')
    if (!cap || reduzido) return
    const medir = () => setExcesso(Math.max(0, Math.round(cap.offsetHeight - tela.altura)))
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(cap)
    return () => obs.disconnect()
  }, [tela.altura, reduzido])
  useLayoutEffect(() => {
    trilho.current?.style.setProperty('--leitura', `${excesso}px`)
  }, [excesso, trilho])
  const leu = gruda + excesso / tela.trilho // onde a leitura termina e a faixa começa a andar
  const yLeitura = useTransform(p, [gruda, leu], [0, -excesso])
  // A largada é dada com o Sobre na metade da subida.
  const partida = gruda * 0.5
  // Onde a faixa chega à Stack e PARA: as últimas PARADA telas do trilho são da troca de cards (com movimento
  // reduzido não há parada: a Curva vira uma página comum).
  const chega = reduzido ? 1 : 1 - (PARADA * tela.altura) / tela.trilho
  const R = chega - leu // a parte horizontal: do fim da leitura (ou de grudar, sem leitura) até chegar à Stack

  // A faixa anda em velocidade constante do momento em que gruda (ou termina a leitura) até chegar à Stack, e para
  // ali. useTransform com duas listas é interpolação linear, e PRENDE nas pontas: depois de `chega`, x fica em uma
  // tela para a esquerda.
  const x = useTransform(p, [leu, chega], [0, -tela.largura])
  // O progresso da parada (0 a 1), entregue à Stack: é ele que escolhe o card.
  const etapa = useTransform(p, [chega, 1], [0, 1])

  // O caminho da pista, em coordenadas da faixa (duas telas de largura).
  const L = tela.largura
  const A = tela.altura
  // A escala da pista para a tela atual, antes de qualquer conta (veja ajustarPistaParaTela). Repetir não muda nada:
  // a mesma tela dá sempre os mesmos valores.
  ajustarPistaParaTela(window.innerWidth)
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
  // Do meio da pista até a borda de fora da calçada.
  const bordaDaPista = LARGURA_PISTA / 2 + CALCADA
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
    return {
      largura: 2 * L,
      altura: A,
      ...montar(pontos),
      curvas: [],
      entrada: [],
      saida: [],
      acima: 0,
      emprestado: 0,
      troca: 0,
    }
  }, [L, A, centro, margem, desvio, baixo, divisa, topo, direita])

  // Onde cada trecho termina, em comprimento do caminho (s = segmentos: 0 a largada, 1 o desvio, 2 a descida...).
  const fim = (i: number) => geo.segmentos[i].inicio + geo.segmentos[i].comprimento
  // Na largada, o Skyline já está na reta de cima, inteiro: a frente dele fica um carro e um respiro depois da curva.
  // O rival larga à frente (a vantagem dele), na mesma reta.
  const largada = fim(0) + COMPRIMENTO_CARRO + 24
  // O roteiro dos carros. Como a tela não para, eles andam mais rápido que ela nos trechos em que ela os deixaria para
  // trás, e sempre ficam visíveis:
  //   - antes de grudar, enquanto o Sobre ainda sobe: terminam a reta de cima e DESCEM a margem esquerda. A descida
  //     acompanha a tela subindo (o pé do Sobre só aparece quando ele gruda, junto com os carros);
  //   - na metade da parte horizontal, chegam à divisa (no meio da tela) pela reta de baixo;
  //   - sobem a divisa rápido (até 65%) e chegam ao topo da Stack junto com ela;
  //   - na parada (a faixa parada, os cards trocando), atravessam devagar a reta do topo da Stack;
  //   - no fim do trilho, estão na quina de cima à direita: a troca com a Corrida, que os leva para baixo já com a
  //     página rolando na vertical.
  const comprimento = useTransform(
    p,
    // Durante a leitura (gruda → leu) os carros esperam na curva de baixo à esquerda (fim(2)).
    [0, partida, gruda * 0.65, gruda, leu + 1e-6, leu + 0.5 * R, chega, 1],
    [largada, largada, fim(1), fim(2), fim(2), fim(3), fim(4), fim(5)],
  )

  return (
    <m.div className="curva__faixa" style={{ x }}>
      {/* O respiro do topo de cada painel, do tamanho da pista que passa ali (calculado aqui, junto do caminho, para
          nunca desalinhar): no Sobre, o desvio da largada; na Stack, a reta do topo. */}
      {/* No Sobre, a pista o contorna por três lados: a margem esquerda, a reta de baixo e a divisa (a borda direita).
          A área livre de cada lado vem do mesmo cálculo do caminho: onde a pista passa + meia pista com a calçada +
          uma folga. Assim o conteúdo nunca encosta nela, em qualquer tela. */}
      <m.div
        ref={painelSobre}
        className={`curva__painel${excesso > 0 ? ' curva__painel--leitura' : ''}`}
        style={
          {
            '--respiro': `${desvio + 40}px`,
            '--livre-esquerda': `${margem + bordaDaPista + 20}px`,
            '--livre-direita': `${bordaDaPista + 20}px`,
            '--livre-baixo': `${A - baixo + bordaDaPista + 16}px`,
          } as CSSProperties
        }
      >
        <m.div style={{ y: yLeitura }}>
          <Sobre />
        </m.div>
      </m.div>
      {/* Na Stack, a pista sobe pela divisa (a borda esquerda do painel), atravessa o topo e desce pela margem direita:
          os lados livres vêm da mesma conta do Sobre. */}
      <div
        className="curva__painel"
        style={
          {
            '--respiro': `${topo + 40}px`,
            '--livre-esquerda': `${bordaDaPista + 24}px`,
            '--livre-direita': `${L - (direita - L) + bordaDaPista + 24}px`,
          } as CSSProperties
        }
      >
        <Stack etapa={reduzido ? undefined : etapa} />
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
          ate={fim(5)}
        />
      </svg>
    </m.div>
  )
}
