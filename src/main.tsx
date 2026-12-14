import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './styles/tokens.css';
import './styles/global.css';
import './i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const root = createRoot(document.getElementById('root')!);

// Show the boot splash first; mount the ERP only after it has been visible
// for 3 seconds so the splash is not hidden behind an early React paint.
setTimeout(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const boot = document.querySelector('.boot');
  if (boot) boot.remove();
}, 3000);
