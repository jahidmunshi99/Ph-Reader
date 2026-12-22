/**
 * @file Entry point of the interface: loads the texts and styles and draws the app.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.jsx';
import { startLocalization } from './locales/index.js';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

await startLocalization();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
