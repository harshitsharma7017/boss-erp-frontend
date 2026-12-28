import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './styles/tokens.css';
import './styles/global.css';
import { savedLanguage, setLanguage } from './i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const root = createRoot(document.getElementById('root')!);

// Fetched while the splash shows, so the first render is already in the user's language.
// If it cannot be loaded the app starts in English and LanguageBanner says so.
const languageReady = setLanguage(savedLanguage()).catch(() => {});

// Show the boot splash first; mount the ERP only after it has been visible
// for 3 seconds so the splash is not hidden behind an early React paint.
// The native apps restore their saved session (secure storage) before the first request.
const nativeReady =
  import.meta.env.VITE_NATIVE === '1'
    ? import('./native/boot').then((m) => m.bootNative())
    : Promise.resolve();

setTimeout(async () => {
  await languageReady;
  await nativeReady.catch(() => {});
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const boot = document.querySelector('.boot');
  if (boot) boot.remove();
}, 3000);
