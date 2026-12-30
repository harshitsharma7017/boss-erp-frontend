import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './styles/tokens.css';
import './styles/global.css';
import { savedLanguage, setLanguage } from './i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { App } from './App';

const root = createRoot(document.getElementById('root')!);

// The splash in index.html stays until both of these are done; nothing waits for a fixed time.
// The language is fetched first so the first render is already in the user's language.
// If it cannot be loaded the app starts in English and LanguageBanner says so.
const languageReady = setLanguage(savedLanguage()).catch(() => {});

// The native apps restore their saved session (secure storage) before the first request.
const nativeReady =
  import.meta.env.VITE_NATIVE === '1'
    ? import('./native/boot').then((m) => m.bootNative()).catch(() => {})
    : Promise.resolve();

void Promise.all([languageReady, nativeReady]).then(() => {
  // Committed synchronously, so there is no empty frame between the splash and the app.
  flushSync(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  );
  document.querySelector('.boot')?.remove();
});
