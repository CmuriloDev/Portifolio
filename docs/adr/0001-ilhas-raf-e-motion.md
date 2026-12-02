# Ilhas rAF e Motion: um dono por elemento

As animações se dividem entre duas ferramentas. O Motion cuida da interface: entrada e saída de elementos, menus, microinterações e transições. Laços `requestAnimationFrame` escritos à mão cuidam dos efeitos customizados: 3D, cursor, partículas e física. Cada elemento tem um único dono do seu `transform` e da sua `opacity`, porque, se dois laços escrevem no mesmo elemento, a última escrita vence a cada quadro e a animação treme. Por isso, um componente rAF é uma ilha: o Motion pode animar o contêiner de fora, mas nunca um elemento dentro dela. A preferência de movimento reduzido vem de uma fonte única que os dois lados respeitam.

Quando uma animação precisa atravessar a fronteira, a ilha não entrega o próprio elemento: ela entrega uma medida, como um retângulo ou um número de progresso, e o outro lado anima um elemento que é dele.

## Considered Options

- **O Motion orquestra tudo** (o rAF dentro de `useAnimationFrame`): rejeitada. Esconderia o mecanismo do laço, que o autor quer aprender, e prenderia os efeitos customizados à API do Motion.
- **Divisão por propriedade** (no mesmo elemento, o Motion anima a opacity e o rAF o transform): rejeitada. Funciona até alguém animar a propriedade "do outro" sem perceber, e aí o bug só aparece em movimento.
