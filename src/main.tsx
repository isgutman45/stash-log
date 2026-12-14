import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { cleanupPhotos } from './db';
import { ensureSeeded } from './seed';
import './styles.css';

async function start() {
  try {
    await ensureSeeded();
    await cleanupPhotos();
    // Ask once; browsers may grant silently (installed PWAs) or ignore it.
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch (e) {
    console.error(e);
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js'));
}

start();
