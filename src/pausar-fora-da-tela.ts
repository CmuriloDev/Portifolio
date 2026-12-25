/**
 * Pausa as animações CSS de cada <section> enquanto ela está fora da tela.
 *
 * Animações em loop infinito (o Charger da Stack, a moeda da Abertura, os desenhos do Sobre...) continuam rodando
 * fora da tela: o navegador recalcula o estilo delas a cada quadro, e as que não podem ir para a placa de vídeo
 * repintam a página. Enquanto o visitante rola por outra seção, esse trabalho rouba tempo dos carros da pista.
 *
 * Como: um IntersectionObserver avisa quando cada <section> entra ou sai da tela; quem está fora ganha o atributo
 * data-fora, e o CSS (index.css) pausa as animações dentro dela. O MutationObserver acha as seções que o React monta
 * depois (o observador precisa receber cada elemento).
 */
export function pausarForaDaTela(raiz: HTMLElement) {
  // rootMargin: uma margem de meia tela, para a animação já estar andando quando a seção aparece.
  const visibilidade = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) e.target.toggleAttribute('data-fora', !e.isIntersecting)
    },
    { rootMargin: '50% 0px' },
  )
  const vistas = new WeakSet<Element>()
  const procurar = () => {
    for (const s of raiz.querySelectorAll('section')) {
      if (vistas.has(s)) continue
      vistas.add(s)
      visibilidade.observe(s)
    }
  }
  new MutationObserver(procurar).observe(raiz, { childList: true, subtree: true })
  procurar()
}
