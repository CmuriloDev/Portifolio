import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// A fonte pixel dos títulos: importar o pacote registra o @font-face; o Vite copia os arquivos dela para o build.
import '@fontsource-variable/pixelify-sans'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
