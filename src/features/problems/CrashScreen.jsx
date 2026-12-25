/**
 * @file What is shown when drawing the window fails: what happened and a way to start again.
 */
import { Component, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { logProblem } from '../../services/native/log.js';
import { hasKeptWork, keepAllNow } from '../../stores/recovery-store.js';

/** @typedef {{ children: import('react').ReactNode }} Props */
/** @typedef {{ hasFailed: boolean }} State */

/**
 * Catches errors while drawing what is inside it, logs them and shows `CrashScreen` instead of an
 * empty window.
 *
 * @extends {Component<Props, State>}
 */
export class CrashBoundary extends Component {
  /** @override */
  state = { hasFailed: false };

  /** @returns {{ hasFailed: boolean }} The state after an error. */
  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  /**
   * @override
   * @param {Error} error What was thrown.
   */
  componentDidCatch(error) {
    void logProblem('drawing', error);
  }

  /** @override */
  render() {
    return this.state.hasFailed ? <CrashScreen /> : this.props.children;
  }
}

/**
 * Draws the message and the button.
 *
 * @returns {import('react').JSX.Element} The screen.
 */
function CrashScreen() {
  const { t } = useTranslation();
  const [isKept, setIsKept] = useState(hasKeptWork);
  // The window may be closed and not drawn again.
  useEffect(() => void keepAllNow().then(() => setIsKept(hasKeptWork())), []);
  const startAgain = async () => {
    await keepAllNow();
    window.location.reload();
  };
  return (
    <main
      role="alert"
      className="grid h-screen place-content-center justify-items-center gap-2 p-8 text-center"
    >
      <h1 className="text-title-m font-bold">{t('crash.title')}</h1>
      <p>{t('crash.text')}</p>
      <p className="mb-3">{isKept && t('crash.kept')}</p>
      <Button look="primary" onPress={startAgain}>
        {t('crash.reload')}
      </Button>
    </main>
  );
}
