import { adicionar, remover, type ModuloEfeito } from '../lib/scheduler'

/**
 * Rastros: as motos de luz do TRON correndo pela grade da Abertura, de vez em quando.
 *
 * O SVG dos rastros é um plano deitado igual ao chão (mesmo tamanho, mesmo rotateX), só que parado. O chão anda pelo
 * CSS; para a moto andar junto com as linhas, a cada quadro lemos quanto o chão já andou (currentTime da animação CSS)
 * e somamos esse deslocamento à posição dela. Assim JS e CSS usam o mesmo relógio.
 *
 * Cada moto anda sobre as linhas, de cruzamento em cruzamento (as coordenadas dela são em células, números inteiros).
 * Ao chegar num cruzamento, às vezes vira 90°. O rastro são os últimos SEGMENTOS trechos percorridos, cada um uma
 * <line> do pool, mais apagada quanto mais antiga. Depois de um tempo a moto se apaga e, após uma pausa, outra nasce.
 */

/** Quantas motos podem existir ao mesmo tempo, e quantos trechos (de uma célula) cada rastro tem. */
export const MOTOS = 2
export const SEGMENTOS = 9
/** Velocidade da moto, em células por segundo. */
const VELOCIDADE = 4
/** Chance de virar a cada cruzamento. */
const CHANCE_VIRAR = 0.3
/** Quanto tempo a moto corre antes de se apagar, e quanto dura o apagar, em ms. */
const VIDA_MIN = 3000
const VIDA_MAX = 6000
const APAGAR_MS = 700
/** Pausa até a próxima moto nascer, em ms: é o que faz a dinâmica ser ocasional, e não constante. */
const PAUSA_MIN = 1200
const PAUSA_MAX = 4000

type Direcao = [number, number]
/** Para cima é para longe (y menor); para baixo é na direção de quem olha. */
const DIRECOES: Direcao[] = [[0, -1], [1, 0], [-1, 0], [0, 1]]

interface Moto {
  /** Cruzamentos já percorridos, em células (o último é de onde a moto saiu). */
  caminho: Direcao[]
  direcao: Direcao
  /** Quanto já andou do cruzamento atual até o próximo, de 0 a 1. */
  progresso: number
  nascimento: number
  vida: number
  /** Enquanto apagada, o instante em que a próxima nasce. */
  renasce: number
  ativa: boolean
  linhas: SVGLineElement[]
}

const sortear = (min: number, max: number) => min + Math.random() * (max - min)

export function criarRastros(svg: SVGSVGElement, chao: HTMLElement): () => void {
  const linhas = [...svg.querySelectorAll<SVGLineElement>('line[data-rastro]')]
  const motos: Moto[] = Array.from({ length: MOTOS }, (_, i) => ({
    caminho: [],
    direcao: DIRECOES[0],
    progresso: 0,
    nascimento: 0,
    vida: 0,
    // A primeira moto nasce logo; a segunda, um pouco depois, para não chegarem juntas.
    renasce: performance.now() + 600 + i * 2500,
    ativa: false,
    linhas: linhas.slice(i * SEGMENTOS, (i + 1) * SEGMENTOS),
  }))

  /** Quanto o chão já andou, em px do plano: o mesmo cálculo que o CSS faz com translateY. */
  function deslocamento(celula: number) {
    const animacao = chao.getAnimations()[0]
    if (!animacao) return 0
    const tempo = Number(animacao.currentTime ?? 0)
    const duracao = Number(animacao.effect?.getComputedTiming().duration ?? 1)
    return (tempo / duracao) * celula
  }

  function nascer(moto: Moto, agora: number, celula: number, rolagem: number) {
    const largura = chao.offsetWidth
    const altura = chao.offsetHeight
    // A parte visível do plano é o terço do meio (o plano tem 300% da largura da tela) e o pé (onde a grade não some).
    const terco = largura / 3
    const x = Math.round((largura / 2 + sortear(-0.35, 0.35) * terco) / celula)
    // y em coordenadas "do mundo": desconta o que o chão já andou, para a moto aparecer agora no pé da tela.
    const y = Math.round((altura - sortear(2, 7) * celula - rolagem) / celula)
    moto.caminho = [[x, y]]
    moto.direcao = DIRECOES[Math.floor(Math.random() * 3)] // nunca nasce vindo na direção de quem olha
    moto.progresso = 0
    moto.nascimento = agora
    moto.vida = sortear(VIDA_MIN, VIDA_MAX)
    moto.ativa = true
  }

  function andar(moto: Moto, dt: number) {
    moto.progresso += (VELOCIDADE * dt) / 1000
    while (moto.progresso >= 1) {
      moto.progresso -= 1
      const [x, y] = moto.caminho[moto.caminho.length - 1]
      moto.caminho.push([x + moto.direcao[0], y + moto.direcao[1]])
      // Só guardamos o que o rastro desenha.
      if (moto.caminho.length > SEGMENTOS + 1) moto.caminho.shift()
      if (Math.random() < CHANCE_VIRAR) {
        // Virar 90°: troca x por y. O sinal sorteado escolhe esquerda ou direita.
        const lado = Math.random() < 0.5 ? 1 : -1
        moto.direcao = [moto.direcao[1] * lado, moto.direcao[0] * lado]
      }
    }
  }

  function desenhar(moto: Moto, agora: number, celula: number, rolagem: number) {
    // O brilho geral: acende rápido ao nascer e apaga no fim da vida.
    const idade = agora - moto.nascimento
    const brilho = Math.min(1, idade / 200, (moto.vida - idade) / APAGAR_MS)
    // Os pontos do rastro, do mais velho à cabeça (que está no meio do caminho até o próximo cruzamento).
    const [ux, uy] = moto.caminho[moto.caminho.length - 1]
    const pontos = [
      ...moto.caminho,
      [ux + moto.direcao[0] * moto.progresso, uy + moto.direcao[1] * moto.progresso],
    ]
    moto.linhas.forEach((linha, s) => {
      // s = 0 é o trecho da cabeça; cada trecho para trás fica mais apagado.
      const fim = pontos[pontos.length - 1 - s]
      const inicio = pontos[pontos.length - 2 - s]
      if (!inicio || brilho <= 0) {
        linha.setAttribute('opacity', '0')
        return
      }
      linha.setAttribute('x1', (inicio[0] * celula).toFixed(1))
      linha.setAttribute('y1', (inicio[1] * celula + rolagem).toFixed(1))
      linha.setAttribute('x2', (fim[0] * celula).toFixed(1))
      linha.setAttribute('y2', (fim[1] * celula + rolagem).toFixed(1))
      linha.setAttribute('opacity', ((1 - s / SEGMENTOS) * brilho).toFixed(2))
    })
  }

  const modulo: ModuloEfeito = {
    nome: 'rastros',
    // 30 fps bastam: a moto anda devagar, e é metade do trabalho de 60.
    fps: 30,
    start() {},
    stop() {
      linhas.forEach((linha) => linha.setAttribute('opacity', '0'))
    },
    update(agora, dt) {
      const celula = parseFloat(getComputedStyle(chao).getPropertyValue('--celula')) || 80
      const rolagem = deslocamento(celula)
      for (const moto of motos) {
        if (!moto.ativa) {
          if (agora >= moto.renasce) nascer(moto, agora, celula, rolagem)
          else continue
        }
        if (agora - moto.nascimento >= moto.vida) {
          moto.ativa = false
          moto.renasce = agora + sortear(PAUSA_MIN, PAUSA_MAX)
          moto.linhas.forEach((linha) => linha.setAttribute('opacity', '0'))
          continue
        }
        andar(moto, dt)
        desenhar(moto, agora, celula, rolagem)
      }
    },
  }

  adicionar(modulo)
  return () => remover(modulo)
}
