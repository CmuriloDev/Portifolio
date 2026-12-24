import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// As fontes: importar o pacote registra o @font-face; o Vite copia os arquivos delas para o build.
// Space Grotesk nos títulos (geométrica, de tecnologia). Os números e rótulos usam a fonte do sistema (San Francisco no Mac).
import '@fontsource-variable/space-grotesk'
import './index.css'
import App from './App.tsx'
import { pausarForaDaTela } from './pausar-fora-da-tela'

const raiz = document.getElementById('root')!
pausarForaDaTela(raiz)

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
