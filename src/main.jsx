/**
 * @file Entry point of the interface: loads the texts and styles, asks which system it is, and draws
 * the app.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.jsx';
import { detectPlatform, PlatformProvider } from './app/platform.js';
import { CrashBoundary } from './features/problems/CrashScreen.jsx';
import { startLocalization } from './locales/index.js';
import { logProblem } from './services/native/log.js';
import { openStartFiles } from './stores/documents-store.js';
import { findWork } from './stores/recovery-store.js';
import { startSettings } from './stores/settings-store.js';
import { startUpdates } from './stores/updates-store.js';
import './styles/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

// Some events carry only a message, such as the one about a resize that needs another round.
window.addEventListener(
  'error',
  (event) => void logProblem('window', event.error ?? event.message),
);
window.addEventListener('unhandledrejection', (event) => void logProblem('window', event.reason));

// A file that is dropped where nothing takes it would replace the app in the web view.
for (const type of /** @type {const} */ (['dragover', 'drop'])) {
  window.addEventListener(type, (event) => event.preventDefault());
}

const [platform] = await Promise.all([detectPlatform(), startLocalization(), startSettings()]);
// Before any document is opened, because it closes those of a window that was drawn before.
if (platform.info) await findWork();
createRoot(root).render(
  <StrictMode>
    <CrashBoundary>
      <PlatformProvider value={platform}>
        <App />
      </PlatformProvider>
    </CrashBoundary>
  </StrictMode>,
);
if (platform.info) {
  void openStartFiles();
  void startUpdates();
}
