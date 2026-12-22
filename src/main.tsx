import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// As fontes: importar o pacote registra o @font-face; o Vite copia os arquivos delas para o build.
// Space Grotesk nos títulos (geométrica, de tecnologia); JetBrains Mono nos números e rótulos (código e telemetria).
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
