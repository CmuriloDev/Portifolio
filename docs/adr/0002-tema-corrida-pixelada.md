# 0002 — Tema: corrida pixelada

## Contexto

O portfólio passou pelo tema TRON (guardado no branch `tema/tron`) e adotou o de corrida, em pixel art. Testamos variações e tomamos decisões que não se deduzem do código; sem registro, a próxima mudança as contradiz sem perceber.

## Decisões

1. **O pixel do tema é de 4 px** (`PX` em `src/efeitos/pixel.ts`). Tudo que é pixel art usa essa unidade: pista, bandeira, cenário da Abertura. Pixels de tamanhos diferentes na mesma tela quebram a ilusão.
2. **Pixel art se faz em baixa resolução e se amplia** (`image-rendering: pixelated`), ou com medidas múltiplas de `PX` e `shape-rendering: crispEdges`. Nunca suavizar: sem degradês lisos e sem bordas semitransparentes; luz e sombra em degraus.
3. **Os carros ficam lisos.** Testamos sprites pixelados de 40 px de largura e ficaram ilegíveis. Cenário pixelado com personagens desenhados é uma combinação comum em jogos indie. Para tentar de novo, só com sprites bem maiores (≥ 64 px).
4. **A cor da marca é o vermelho da zebra** (`--marca: #e10600`). Ela vem da pista, não de um carro: nenhum dos dois carros representa o autor.
5. **A fonte pixel (Pixelify Sans) só vai nos títulos.** No texto corrido ela fica ilegível. Ela foi escolhida em vez da Press Start 2P porque tem largura normal e não estoura títulos no celular.
6. **Só a Abertura é creme;** o resto é a pista à noite, escura.

## Consequências

- Todo efeito novo precisa caber na grade de 4 px e na paleta curta.
- Toda animação contínua é uma ilha rAF do scheduler (ADR 0001), pausada fora da tela e parada com movimento reduzido.
