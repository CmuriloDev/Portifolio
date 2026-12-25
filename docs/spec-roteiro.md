# Spec: roteiro até o deploy e a versão 3D

Escrito em 25/12/2026. O que falta para publicar o portfólio, e o que vem depois dele.

## Regra que vale para tudo

**O rosto sempre aparece.** Isto é um portfólio, não uma página de venda. A abertura com o retrato (e o capacete
neon) continua sendo a primeira coisa que o visitante vê. Nenhuma melhoria, 3D incluído, toma o lugar do rosto:
entra em volta dele.

Também valem as decisões já tomadas: estilo minimalista; a pista de corrida que percorre o site fica; o mascote
do Dodge Charger fica (pode mudar de seção).

## Fase 1: antes do deploy

Por ordem. Cada item termina com build, lint e conferência no navegador (desktop e celular).

### 1. Experiência

- Ponto de partida: mostradores de painel (conta-giros com ponteiro) para os números, placa de box (P1/P2,
  período, duração) e bandeira quadriculada na experiência atual.
- Já testado e **rejeitado**: barra riscando o texto, placar com desfoque, telemetria com gráfico, letreiro
  gigante da empresa, nome pintado no asfalto em 3D, giro de câmera em curva. Não repetir.
- Critério: hierarquia clara (número → empresa → resumo → tópicos) e vontade de ler.

### 2. Educação

- Revisar a hierarquia e a estilização, coerente com a nova Experiência, sem repetir cards.

### 3. Contato

- Revisar a hierarquia e a estilização. Deixar óbvio o que fazer (e-mail, LinkedIn, GitHub, currículo).
- O currículo em PDF (`photos/Currículo_Carlos_Murilo.pdf`) continua fora do Git.

### 4. Otimização

- Medir antes de mexer: Lighthouse (desempenho, acessibilidade, SEO) e o tempo de carga da abertura.
- Pontos já conhecidos:
  - os quadros da abertura (≈ 16 MB em 1080p, ≈ 8 MB em 720p);
  - o pacote `@fontsource-variable/jetbrains-mono`, sem uso (remover);
  - imagens grandes em `photos/`;
  - a fluidez dos carros da pista em máquinas fracas (teste com a CPU 4× mais lenta).
- Meta: a abertura interativa rápido no celular em 4G.

### 5. Responsividade (mobile)

- Passar seção por seção em 360, 390, 768 e 1024 px de largura: abertura, Curva (Sobre e Stack), Experiência,
  Projetos, Educação, Contato e a pista.
- O carrossel da Stack, os mostradores e as molduras precisam caber sem cortar nem sobrepor.
- Toque: nada pode depender só do hover.

### 6. Logo reveal

- Uma animação de entrada com a logo, antes da abertura, em duas versões: desktop e mobile.
- Curta (por volta de 2 s), que não atrase o carregamento: ela roda enquanto os primeiros quadros da abertura
  baixam, e termina mostrando o rosto.
- A logo ainda precisa ser definida (desenho e formato).
- Respeitar `prefers-reduced-motion` (mostrar a logo parada ou pular a animação).

### 7. Deploy

- Juntar `tema/corrida` na `develop` e publicar a partir dela. As outras branches de tema (`tron`, `cyberpunk`,
  `jogo-de-corrida`) ficam de fora.
- Hospedagem: Vercel (gratuita, faz o build do Vite sozinha e republica a cada push). O cadastro e a conexão com o
  GitHub são feitos pelo dono da conta.
- Antes de publicar: título e descrição da página, imagem de prévia para links (Open Graph), favicon.

## Fase 2: depois do deploy, o site 3D

Objetivo: deixar o portfólio imersivo com 3D de verdade (cena, luz, câmera), não só planos inclinados em CSS.
Feito numa branch própria (`tema/3d`), sem mexer no site publicado até estar pronto.

### Ferramentas

- **Three.js**: desenha 3D no navegador pela placa de vídeo (WebGL).
- **React Three Fiber (R3F)**: escreve as cenas como componentes React.
- **drei**: os prontos do R3F (câmera, luzes, carregar modelos, `ScrollControls` para ligar a cena ao scroll).

### O que fazer, em ordem

1. **A estrada 3D (aprender fazendo).** A pista que já percorre o site vira uma estrada em 3D, com a câmera
   "dirigindo" por ela conforme o scroll, e as seções aparecem como placas na beira da estrada.
   Fundamentos que essa etapa ensina: cena, câmera, luz, materiais, e a ligação com o scroll.
   **Esta parte é feita em modo de ensino**: o dono do portfólio quer aprender R3F.
2. **O carro 3D como fio condutor.** Um modelo `.glb` do carro que a câmera orbita com o scroll (farol acendendo,
   rodas girando), presente ao fundo e reagindo a cada seção.

### Cuidados

- **Peso**: o Three.js soma uns 150 KB; um modelo de carro, de 2 a 10 MB. Carregar só depois da abertura.
- **Desempenho**: GPU integrada e celular fraco. Modelo leve, e uma versão simplificada (ou sem 3D) para
  aparelhos fracos e para quem pede menos movimento.
- **Licença do modelo**: só modelos com licença livre (Sketchfab com CC, conferindo cada um). Carro de marca real
  pode ter restrição; um carro estilizado genérico evita o problema.
- **O rosto continua na abertura**, como primeira coisa da página.

### Referências

- Bruno Simon (bruno-simon.com): portfólio em que se dirige um carro por um mundo 3D. Inspiração, não cópia.
- Three.js Journey: o curso de referência e a vitrine dos projetos dos alunos.
- Exemplos do R3F e do grupo Poimandres (pmnd.rs): carros, garagens, cenas controladas por scroll.
