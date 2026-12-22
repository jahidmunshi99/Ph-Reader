/**
 * @file Entry point of the interface: loads the texts and styles, asks which system it is, and draws
 * the app.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.jsx';
import { detectPlatform, PlatformProvider } from './app/platform.js';
import { startLocalization } from './locales/index.js';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

const [platform] = await Promise.all([detectPlatform(), startLocalization()]);
createRoot(root).render(
  <StrictMode>
    <PlatformProvider value={platform}>
      <App />
    </PlatformProvider>
  </StrictMode>,
);
