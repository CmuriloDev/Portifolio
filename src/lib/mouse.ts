/**
 * Mouse: a fonte única da posição do ponteiro para todos os efeitos (o modelo "híbrido").
 *
 * Um só listener de pointermove guarda a última posição; cada efeito lê esse valor no seu update, do jeito dele. O
 * listener não fica ligado o tempo todo: cada efeito chama usar() no start e liberar() no stop, e o listener só existe
 * enquanto alguém estiver usando (contagem de referências).
 *
 * pointermove em vez de mousemove: o mesmo evento cobre mouse, caneta e dedo.
 */

/** Posição do ponteiro em pixels da janela (clientX/clientY). null enquanto o ponteiro não se mexeu. */
export const ponteiro: { x: number | null; y: number | null } = { x: null, y: null }

let usuarios = 0

function aoMover(evento: PointerEvent) {
  ponteiro.x = evento.clientX
  ponteiro.y = evento.clientY
}

/** Começa a usar a posição do ponteiro. Liga o listener se for o primeiro. */
export function usar() {
  usuarios += 1
  if (usuarios === 1) {
    // passive: true avisa o navegador que nunca chamamos preventDefault, então ele não espera por nós para rolar.
    window.addEventListener('pointermove', aoMover, { passive: true })
  }
}

/** Para de usar. Desliga o listener se era o último. */
export function liberar() {
  if (usuarios === 0) return
  usuarios -= 1
  if (usuarios === 0) {
    window.removeEventListener('pointermove', aoMover)
  }
}
