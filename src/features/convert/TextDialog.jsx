/**
 * @file Saves the text of a document as a plain text file (S18).
 */
import { CircleCheck, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { stemOf } from '../../services/export/names.js';
import { readPlainText } from '../../services/export/page-text.js';
import { joinPages } from '../../services/export/plain-text.js';
import { logProblem } from '../../services/native/log.js';
import { saveText } from '../../services/native/recognition.js';
import { showDialog } from '../../stores/window-store.js';
import { usePagesChoice } from './PagesChoice.jsx';
import { useChanged } from './use-changed.js';

/** Letters that the preview shows. */
const SHOWN = 3000;

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function TextDialog({ document: { id, name, ...document } }) {
  const { t } = useTranslation();
  const { pages, choice } = usePagesChoice({ id, name, ...document });
  const { pdf, problem: notOpened } = useChanged(id);
  const [hasTitles, setHasTitles] = useState(false);
  const [read, setRead] = useState(/** @type {number | null} */ (null));
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const [saved, setSaved] = useState(/** @type {{ without: number } | null} */ (null));
  const [isEmpty, setIsEmpty] = useState(false);
  const stop = useRef(/** @type {AbortController | null} */ (null));
  useEffect(() => () => stop.current?.abort(), []);
  const first = pages?.[0] ?? null;
  const preview = usePreview(pdf, first);

  const title = hasTitles
    ? (/** @type {number} */ page) => t('convert.text.pageTitle', { page })
    : null;
  const close = () => showDialog(null);
  const save = async () => {
    if (!pdf || !pages) return;
    const { signal } = (stop.current = new AbortController());
    setProblem(null);
    setIsEmpty(false);
    setRead(0);
    try {
      const texts = [];
      for (const [index, page] of pages.entries()) {
        texts.push({ page, text: await readPlainText(pdf, page) });
        if (signal.aborted) return;
        setRead(index + 1);
      }
      const text = joinPages(texts, title);
      if (text === '') setIsEmpty(true);
      else if (await saveText(id, `${stemOf(name)}.txt`, text)) {
        setSaved({ without: texts.filter((page) => page.text === '').length });
      }
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      await logProblem('text', error);
    } finally {
      if (!signal.aborted) setRead(null);
    }
  };

  if (saved) {
    return (
      // A dialog of its own, so that the focus goes to its button.
      <Dialog
        key="result"
        isOpen
        onClose={close}
        title={t('convert.text.saved')}
        icon={CircleCheck}
        actions={
          <Button look="primary" autoFocus onPress={close}>
            {t('control.close')}
          </Button>
        }
      >
        <p>{t('convert.notChanged', { name })}</p>
        {saved.without > 0 && (
          <p className="mt-2 text-secondary">
            {t('convert.text.without', { count: saved.without })}
          </p>
        )}
      </Dialog>
    );
  }
  const isReading = read !== null;
  const count = pages?.length ?? 0;
  const reason = count === 0 ? t('convert.noPages') : pdf ? undefined : t('convert.opening');
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.text.title')}
      icon={FileText}
      width="medium"
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          {!isReading && (
            <Button look="primary" onPress={() => void save()} unavailableReason={reason}>
              {t('convert.text.save')}
            </Button>
          )}
        </>
      }
    >
      {isReading ? (
        <Progress
          label={t('convert.text.reading', { page: Math.min(read + 1, count), count })}
          percent={Math.round((read / count) * 100)}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-secondary">{t('convert.text.about')}</p>
          {choice}
          <Checkbox isChecked={hasTitles} onChange={setHasTitles}>
            {t('convert.text.titles')}
          </Checkbox>
          {first !== null && preview !== null && (
            <section aria-label={t('convert.text.preview', { page: first })}>
              <p aria-hidden="true" className="mb-1.5 text-small text-secondary">
                {t('convert.text.preview', { page: first })}
              </p>
              {preview === '' ? (
                <Notice
                  tone="info"
                  title={t('convert.text.noText', { page: first })}
                  text={t('convert.text.scan')}
                />
              ) : (
                <pre
                  tabIndex={0}
                  className="focus-ring max-h-48 overflow-auto rounded-control border border-line-divider bg-surface-canvas p-3 font-sans whitespace-pre-wrap"
                >
                  {joinPages([{ page: first, text: preview.slice(0, SHOWN) }], title)}
                </pre>
              )}
            </section>
          )}
        </div>
      )}
      <div role="alert" className="mt-3 empty:hidden">
        {isEmpty && (
          <Notice tone="warning" title={t('convert.text.empty')} text={t('convert.text.scan')} />
        )}
        {(problem ?? notOpened) && (
          <Notice
            tone="danger"
            title={t('convert.text.failed')}
            text={t(`error.${problem ?? notOpened}`)}
          />
        )}
      </div>
    </Dialog>
  );
}

/**
 * Reads the text of a page.
 *
 * @param {import('../../services/pdf/engine.js').Pdf | null} pdf The document, when it is open.
 * @param {number | null} page The page, or null for none.
 * @returns {string | null} Its text, or null while it is read.
 */
function usePreview(pdf, page) {
  const [text, setText] = useState(/** @type {string | null} */ (null));
  useEffect(() => {
    if (!pdf || !page) return undefined;
    let isHere = true;
    readPlainText(pdf, page).then(
      (next) => isHere && setText(next),
      (error) => {
        if (!isHere) return;
        setText(null);
        void logProblem('text preview', error);
      },
    );
    return () => {
      isHere = false;
    };
  }, [pdf, page]);
  return text;
}
