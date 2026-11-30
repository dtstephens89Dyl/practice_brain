import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { markUpdateReady, setUpdater } from './app/updates';
import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/session.css';

// Offline and installable. A new version waits until it is safe to reload.
setUpdater(registerSW({ onNeedRefresh: markUpdateReady }));

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
