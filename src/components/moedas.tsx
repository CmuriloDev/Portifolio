import type { ReactNode } from 'react'
import { contato } from '../dados/curriculo'
import './moedas.css'

/**
 * Moedas: os atalhos de contato da Abertura (GitHub, LinkedIn, Currículo, WhatsApp, E-mail), como moedas de jogo em pixel art.
 *
 * A regra do tema: a moeda é a FORMA (a borda em pixel, o dourado); o logo e o destino são a SUBSTÂNCIA. Por isso o
 * logo é um SVG vetorial nítido, e não pixelado: pelo mesmo motivo que os carros ficaram suaves (ADR 0002), um logo em
 * pixels fica ilegível nesse tamanho.
 *
 * Os links vêm de `contato` (dados/curriculo.ts), os mesmos do Capítulo Contato: uma fonte só, nunca desencontram.
 * As moedas não giram: movimento contínuo ao lado do nome roubaria a atenção do título.
 */

type Moeda = { nome: string; href: string; icone: ReactNode; externo?: boolean; baixar?: string }

// O currículo mora em public/: o Vite o serve na raiz. BASE_URL é o prefixo do site (/ ou o caminho do repositório).
const CURRICULO = `${import.meta.env.BASE_URL}curriculo-carlos-murilo.pdf`

const MOEDAS: Moeda[] = [
  {
    nome: 'GitHub',
    href: contato.github,
    externo: true,
    icone: (
      <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .32.21.69.82.57A12 12 0 0 0 12 .3" />
    ),
  },
  {
    nome: 'LinkedIn',
    href: contato.linkedin,
    externo: true,
    icone: (
      <>
        <rect x="2" y="9" width="4.2" height="12.5" />
        <circle cx="4.1" cy="4.4" r="2.4" />
        <path d="M9 9h4v1.8c.6-1.1 2-2.15 4-2.15 4.2 0 4.9 2.6 4.9 6v6.85h-4.2v-6.1c0-1.45-.03-3.3-2-3.3-2.03 0-2.34 1.58-2.34 3.2v6.2H9z" />
      </>
    ),
  },
  {
    nome: 'Currículo (PDF)',
    href: CURRICULO,
    baixar: 'curriculo-carlos-murilo.pdf',
    icone: (
      <>
        {/* Uma folha com a seta de baixar. */}
        <path d="M5 2h9l5 5v15H5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12 9v8m-3.5-3.5L12 17l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="2" />
      </>
    ),
  },
  {
    nome: 'WhatsApp',
    // O mesmo link do Contato: wa.me abre a conversa com a mensagem já escrita (encodeURIComponent escapa espaços e
    // acentos para caberem numa URL).
    href: `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(contato.mensagemWhatsapp)}`,
    externo: true,
    icone: (
      <>
        {/* O balão de conversa com o rabinho embaixo à esquerda, e o telefone dentro. */}
        <path
          d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M8.6 7.3c.3-.2.7-.2.9.1l1.1 1.7c.2.3.1.7-.1.9l-.7.6c.6 1.3 1.6 2.3 2.9 2.9l.6-.7c.2-.3.6-.3.9-.1l1.7 1.1c.3.2.4.6.1.9l-.6.9c-.4.5-1.1.7-1.7.5-2.7-.9-4.8-3-5.7-5.7-.2-.6 0-1.3.5-1.7z" />
      </>
    ),
  },
  {
    nome: 'E-mail',
    href: `mailto:${contato.email}`,
    icone: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="1" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m3 6 9 7 9-7" fill="none" stroke="currentColor" strokeWidth="2" />
      </>
    ),
  },
]

export default function Moedas() {
  return (
    <nav className="moedas" aria-label="Contatos">
      {MOEDAS.map((m) => (
        <a
          key={m.nome}
          className="moeda"
          href={m.href}
          aria-label={m.nome}
          data-nome={m.nome}
          // Links externos abrem em outra aba; noopener impede a outra página de controlar esta (window.opener).
          {...(m.externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          // download: o navegador baixa o arquivo, com esse nome, em vez de abri-lo.
          {...(m.baixar ? { download: m.baixar } : {})}
        >
          {/* A moeda: a borda escura (fora) e o dourado (dentro), as duas recortadas no mesmo círculo em degraus. */}
          <span className="moeda__borda" aria-hidden="true">
            <span className="moeda__face">
              <svg className="moeda__icone" viewBox="0 0 24 24" fill="currentColor">
                {m.icone}
              </svg>
            </span>
          </span>
        </a>
      ))}
    </nav>
  )
}
