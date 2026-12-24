/**
 * @file Asks which pages to print (S19). Printer, copies and paper are chosen in the dialog of the
 * system, which opens after it.
 */
import { Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { RadioGroup } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { logProblem } from '../../services/native/log.js';
import { getPdf } from '../../services/pdf/engine.js';
import { readPageRanges } from '../../services/pdf/page-ranges.js';
import { mayPrint, preparePrint } from '../../services/pdf/print.js';
import { openChanged } from './open-changed.js';
import { useLoaded } from './use-loaded.js';

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @param {() => void} props.onClose Closes the dialog.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function PrintDialog({ document: { id, pageCount, view }, onClose }) {
  const { t } = useTranslation();
  const isAllowed = useLoaded(id, mayPrint, true) !== false;
  const [choice, setChoice] = useState(/** @type {'all' | 'current' | 'range'} */ ('all'));
  const [range, setRange] = useState('');
  const [drawn, setDrawn] = useState(/** @type {number | null} */ (null));
  const [hasFailed, setHasFailed] = useState(false);
  const stop = useRef(/** @type {AbortController | null} */ (null));
  useEffect(() => () => stop.current?.abort(), []);

  const pages = {
    all: () => Array.from({ length: pageCount }, (_, index) => index + 1),
    current: () => [view.page],
    range: () => readPageRanges(range, pageCount),
  }[choice]();

  const print = async () => {
    const shown = getPdf(id);
    if (!shown || !pages) return;
    const { signal } = (stop.current = new AbortController());
    setHasFailed(false);
    setDrawn(0);
    let close = async () => {};
    try {
      // With marks that are not in the open file, a temporary file with them is printed.
      const changed = await openChanged(id);
      if (changed) ({ close } = changed);
      const pdf = changed?.pdf ?? shown;
      signal.throwIfAborted();
      const open = await preparePrint(pdf, pages, { signal, onDrawn: setDrawn });
      onClose();
      // Lets this dialog disappear first, because the one of the system stops the window.
      await new Promise((resolve) => setTimeout(resolve, 200));
      await open();
    } catch (error) {
      if (signal.aborted) return;
      setDrawn(null);
      setHasFailed(true);
      await logProblem('print', error);
    } finally {
      close().catch((error) => logProblem('print', error));
    }
  };

  const isDrawing = drawn !== null;
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={t('reader.print.title')}
      icon={Printer}
      actions={
        <>
          <Button onPress={onClose}>{t('control.cancel')}</Button>
          {isAllowed && !isDrawing && (
            <Button
              look="primary"
              autoFocus
              onPress={print}
              unavailableReason={pages ? undefined : t('reader.print.noPages')}
            >
              {t('reader.print.print', { count: pages?.length ?? 0 })}
            </Button>
          )}
        </>
      }
    >
      {!isAllowed && (
        <Notice
          tone="warning"
          title={t('reader.print.forbidden')}
          text={t('reader.print.forbiddenText')}
        />
      )}
      {isAllowed && isDrawing && (
        <Progress
          label={t('reader.print.drawing', { drawn, count: pages?.length ?? 0 })}
          percent={Math.round((drawn / (pages?.length ?? 1)) * 100)}
        />
      )}
      {isAllowed && !isDrawing && (
        <div className="flex flex-col gap-3">
          <RadioGroup
            name={t('reader.print.pages')}
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'all', label: t('reader.print.all', { count: pageCount }) },
              { value: 'current', label: t('reader.print.current', { page: view.page }) },
              { value: 'range', label: t('reader.print.range') },
            ]}
          />
          {choice === 'range' && (
            <TextField
              label={t('reader.print.rangeLabel')}
              value={range}
              onChange={setRange}
              help={t('reader.print.rangeHelp')}
              error={
                range && !pages ? t('reader.print.rangeWrong', { count: pageCount }) : undefined
              }
            />
          )}
          <p className="text-secondary">{t('reader.print.next')}</p>
          <div role="alert">
            {hasFailed && (
              <Notice
                tone="danger"
                title={t('reader.print.failed')}
                text={t('reader.print.failedText')}
              />
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
