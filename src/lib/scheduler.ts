/**
 * Scheduler: um único laço requestAnimationFrame para todos os efeitos customizados (ver ADR 0001).
 *
 * Por que um laço só: com um rAF por efeito, cada um lê o mouse e escreve no DOM no seu próprio callback; com um só,
 * todos os efeitos de um quadro rodam juntos, na mesma ordem, a partir do mesmo instante de tempo.
 *
 * Ciclo de vida:
 *   - adicionar(modulo) chama modulo.start() e liga o laço, se ele estiver parado;
 *   - a cada quadro, roda o update() de cada módulo cujo intervalo (1000 / fps) já passou;
 *   - remover(modulo) chama modulo.stop(); se não sobrar nenhum módulo, o laço para sozinho.
 */

/** Um efeito que o scheduler roda. */
export interface ModuloEfeito {
  /** Nome para mensagens de erro. */
  nome: string
  /** Quadros por segundo desejados. Sem valor, roda a cada quadro da tela (60, 120 ou 144 Hz, conforme o monitor). */
  fps?: number
  /** Chamado uma vez, quando o módulo entra no scheduler: prepare o estado, ligue listeners. */
  start(): void
  /** Chamado uma vez, quando o módulo sai do scheduler: desligue listeners, devolva o elemento ao estado inicial. */
  stop(): void
  /**
   * Chamado a cada quadro do módulo.
   * @param agora instante do quadro em ms (o mesmo para todos os módulos do quadro)
   * @param dt ms desde o último update deste módulo, com teto de DT_MAXIMO
   */
  update(agora: number, dt: number): void
}

/** Estado interno de cada módulo: quando ele rodou pela última vez. */
interface Registro {
  modulo: ModuloEfeito
  ultimo: number | null
}

/**
 * Teto do dt. Numa aba em segundo plano o navegador pausa o rAF; ao voltar, o dt seria de vários segundos e um efeito
 * com física daria um "salto". Com o teto, ele continua de onde parou.
 */
const DT_MAXIMO = 100

/** Folga para o fps: os quadros chegam com alguns ms de variação, e sem folga um alvo de 60 fps num monitor de 60 Hz
 *  pularia quadros sempre que um chegasse 0,1 ms adiantado. */
const FOLGA_MS = 1

const registros = new Map<ModuloEfeito, Registro>()
let idQuadro: number | null = null

function quadro(agora: number) {
  // Este quadro já foi consumido. Se um update chamar adicionar() depois de o scheduler ter ficado vazio, adicionar()
  // agenda o próximo quadro, e o fim desta função vê isso e não agenda um segundo (dois laços rodando juntos).
  idQuadro = null

  // Copiamos a lista antes de iterar: um update pode remover módulos (inclusive ele mesmo) no meio do quadro.
  for (const registro of [...registros.values()]) {
    if (!registros.has(registro.modulo)) continue

    const { modulo } = registro
    const intervalo = modulo.fps ? 1000 / modulo.fps : 0

    if (registro.ultimo === null) {
      registro.ultimo = agora
    }
    const decorrido = agora - registro.ultimo
    if (decorrido + FOLGA_MS < intervalo) continue

    // Em vez de "ultimo = agora", avançamos em múltiplos do intervalo: assim o ritmo não escorrega com a variação dos
    // quadros (30 fps fica em 30, não em 28). Se ficou muito para trás (aba em segundo plano), recomeçamos do agora.
    registro.ultimo = intervalo > 0 && decorrido < intervalo * 2 ? registro.ultimo + intervalo : agora

    try {
      modulo.update(agora, Math.min(decorrido, DT_MAXIMO))
    } catch (erro) {
      // Um efeito com erro não pode derrubar os outros: ele sai do scheduler e o resto continua.
      console.error(`[scheduler] o módulo "${modulo.nome}" falhou e foi removido`, erro)
      remover(modulo)
    }
  }

  if (registros.size > 0 && idQuadro === null) {
    idQuadro = requestAnimationFrame(quadro)
  }
}

/** Coloca um módulo para rodar. Adicionar o mesmo módulo duas vezes não faz nada. */
export function adicionar(modulo: ModuloEfeito) {
  if (registros.has(modulo)) return

  registros.set(modulo, { modulo, ultimo: null })
  modulo.start()

  if (idQuadro === null) {
    idQuadro = requestAnimationFrame(quadro)
  }
}

/** Tira um módulo do scheduler. Se for o último, o laço para. */
export function remover(modulo: ModuloEfeito) {
  if (!registros.delete(modulo)) return

  modulo.stop()

  if (registros.size === 0 && idQuadro !== null) {
    cancelAnimationFrame(idQuadro)
    idQuadro = null
  }
}

/** Quantos módulos estão rodando (útil para depurar). */
export function ativos() {
  return registros.size
}
