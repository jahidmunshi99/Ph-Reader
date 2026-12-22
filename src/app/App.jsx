/**
 * @file The first screen of the foundation: shows that the interface and the native side work
 * together. The approved main window (S01) replaces it.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAppInfo } from '../services/native/app-info.js';
import { NativeError } from '../services/native/call.js';

/**
 * Draws the app.
 *
 * @returns {import('react').JSX.Element} The whole window.
 */
export function App() {
  const { t } = useTranslation();
  const [info, setInfo] = useState(
    /** @type {import('../services/native/app-info.js').AppInfo | null} */ (null),
  );
  const [errorCode, setErrorCode] = useState(
    /** @type {import('../services/native/call.js').ErrorCode | null} */ (null),
  );

  useEffect(() => {
    let current = true;
    getAppInfo().then(
      (value) => current && setInfo(value),
      (error) => current && setErrorCode(error instanceof NativeError ? error.code : 'INTERNAL'),
    );
    return () => {
      current = false;
    };
  }, []);

  return (
    <main className="grid min-h-screen place-content-center gap-2 p-8 text-center">
      <h1 className="text-display font-bold">{t('app.name')}</h1>
      <p>{t('app.foundation')}</p>
      {info && (
        <p>
          {t('app.version', { version: info.version, os: t(`os.${info.os}`), arch: info.arch })}
        </p>
      )}
      {errorCode && <p role="alert">{t(`error.${errorCode}`)}</p>}
    </main>
  );
}
