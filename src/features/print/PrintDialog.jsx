/**
 * @file Prints a document (S19): a preview on the left, and on the right the printer, the pages and how
 * they are put on paper. On Windows PhReader prints on its own, and the print dialog of Windows can be
 * used instead. On macOS the print window of the system follows, with printer, copies and sides.
 */
import { Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Progress } from '../../components/common/Progress.jsx';
import { logProblem } from '../../services/native/log.js';
import { windowPaper } from '../../services/native/printing.js';
import { pagesBetween, readPageRanges } from '../../services/pdf/page-ranges.js';
import { allowedDpi } from '../../services/print/allowed.js';
import { dividePages } from '../../services/print/layout.js';
import { roundsOf, sendToPrinter } from '../../services/print/send.js';
import { preparePrint } from '../../services/print/system-window.js';
import { useSettingsStore } from '../../stores/settings-store.js';
import { useChanged } from '../convert/use-changed.js';
import { useLoaded } from '../reader/use-loaded.js';
import { firstOptions, PrintOptions } from './PrintOptions.jsx';
import { Preview } from './Preview.jsx';
import { usePaper } from './use-paper.js';
import { usePrinters } from './use-printers.js';

/** When it is not known what the author allows, nothing is forbidden. */
const USUAL_DPI = 300;

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @param {() => void} props.onClose Closes the dialog.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function PrintDialog({ document, onClose }) {
  const { t } = useTranslation();
  const isDirect = usePlatform().os === 'windows';
  const { id, name, pageCount, view } = document;
  const dpi = useLoaded(id, allowedDpi, USUAL_DPI) ?? USUAL_DPI;
  const { pdf, problem: documentProblem } = useChanged(id);
  // Changes in the dialog are for this time only.
  const [wishes] = useState(() => useSettingsStore.getState().settings.print);
  const printers = usePrinters(isDirect, wishes.printer);
  const paper = usePaper(printers, !isDirect, t('print.otherPaper'), wishes.paper);
  const [options, setOptions] = useState(() => firstOptions(wishes));
  const [isUntouched, setIsUntouched] = useState(true);
  const [progress, setProgress] = useState(
    /** @type {{ drawn: number, count: number, isDirect: boolean } | null} */ (null),
  );
  const [failure, setFailure] = useState(/** @type {string | null} */ (null));
  const stop = useRef(/** @type {AbortController | null} */ (null));
  useEffect(() => () => stop.current?.abort(), []);

  const pages = {
    all: () => pagesBetween(1, pageCount),
    current: () => [view.page],
    range: () => readPageRanges(options.range, pageCount),
  }[options.kind]();
  const count = pages?.length ?? 0;
  const sheets = dividePages(pages ?? [], options.perSheet);
  const { abilities, printer } = printers;
  /** @type {import('../../services/print/layout.js').Arrangement} */
  const arrangement = {
    paper: { width: paper.paper.width, height: paper.paper.height },
    margins: paper.margins,
    direction: options.direction,
    perSheet: options.perSheet,
    scale: { fit: null, actual: 1, custom: options.percent / 100 }[options.size],
  };
  const content = { hasComments: options.content === 'comments', isGray: options.isGray };

  /**
   * Does the work and shows how far it is.
   *
   * @param {number} total How many steps it has.
   * @param {(options: { signal: AbortSignal, onStep: (drawn: number) => void }) => Promise<void>} work
   *   The work.
   */
  const run = async (total, work) => {
    const { signal } = (stop.current = new AbortController());
    const onStep = (/** @type {number} */ drawn) => {
      if (!signal.aborted) setProgress({ drawn, count: total, isDirect: work === direct });
    };
    setFailure(null);
    onStep(0);
    try {
      await work({ signal, onStep });
    } catch (error) {
      if (signal.aborted) return;
      setProgress(null);
      const { code } = /** @type {{ code?: string }} */ (error);
      setFailure(code === 'PRINTER_FAILED' ? t('error.PRINTER_FAILED') : t('print.failedText'));
      await logProblem('print', error);
    }
  };

  /** @type {Parameters<typeof run>[1]} */
  const direct = async ({ signal, onStep }) => {
    if (!pdf || !printer || !abilities) return;
    const { copies, isGray } = options;
    const sides = abilities.hasBothSides ? (options.sides ?? abilities.sides) : 'one';
    const ticket = {
      ...{ printer: printer.name, paper: abilities.paper, copies, sides, isGray },
      title: name,
    };
    const { mostCopies } = abilities;
    const job = { sheets, arrangement, content, dpi, ticket, mostCopies };
    const isPrinted = await sendToPrinter(pdf, job, { signal, onSent: onStep });
    if (isPrinted) onClose();
    else setProgress(null);
  };

  /** @type {Parameters<typeof run>[1]} */
  const inSystemWindow = async ({ signal, onStep }) => {
    if (!pdf) return;
    const job = { sheets, arrangement, content, dpi };
    const prepared = await preparePrint(pdf, job, { signal, onDrawn: onStep });
    if (!isDirect) await windowPaper(prepared.paper);
    onClose();
    // Lets this dialog disappear first, because the one of the system stops the window.
    await new Promise((resolve) => setTimeout(resolve, 200));
    await prepared.open();
  };

  const notReady = !pages
    ? t('print.noPages')
    : documentProblem
      ? t('convert.noPreview')
      : pdf
        ? undefined
        : t('print.opening');
  const noPrinter = !isDirect
    ? undefined
    : !printers.list
      ? t('print.looking')
      : !printer
        ? t('print.setUpFirst')
        : printers.isAsking
          ? t('print.asking')
          : abilities
            ? undefined
            : t('print.printerFailed');
  const isAllowed = dpi > 0;
  const isChoosing = isAllowed && !progress;
  const rounds = roundsOf(options.copies, abilities?.mostCopies ?? 1);
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={t('print.title')}
      icon={Printer}
      width={isChoosing ? 'large' : 'small'}
      actions={
        <>
          {isChoosing && isDirect && (
            <span className="mr-auto self-center">
              <LinkButton
                onPress={() => void run(sheets.length, inSystemWindow)}
                unavailableReason={notReady}
              >
                {t('print.useWindows')}
              </LinkButton>
            </span>
          )}
          <Button onPress={onClose}>{t('control.cancel')}</Button>
          {isChoosing && (
            <Button
              look="primary"
              // The button is made anew when it can be used. It must not take the focus from a choice.
              autoFocus={isUntouched}
              onPress={() =>
                void (isDirect
                  ? run(sheets.length * rounds, direct)
                  : run(sheets.length, inSystemWindow))
              }
              unavailableReason={noPrinter ?? notReady}
            >
              {t(isDirect ? 'print.print' : 'print.continue', { count })}
            </Button>
          )}
        </>
      }
    >
      {!isAllowed && (
        <Notice tone="warning" title={t('print.forbidden')} text={t('print.forbiddenText')} />
      )}
      {isAllowed && progress && (
        <Progress
          label={t(progress.isDirect ? 'print.sending' : 'print.drawing', progress)}
          percent={Math.round((progress.drawn / progress.count) * 100)}
        />
      )}
      {isChoosing && (
        <div className="grid gap-6 compact:grid-cols-2">
          <Preview pdf={pdf} sheets={sheets} arrangement={arrangement} content={content} />
          <div
            className="flex min-w-0 flex-col gap-3.5"
            onPointerDownCapture={() => setIsUntouched(false)}
            onKeyDownCapture={() => setIsUntouched(false)}
          >
            <PrintOptions
              document={document}
              options={options}
              onChange={(change) => setOptions({ ...options, ...change })}
              isRangeWrong={!pages && options.range !== ''}
              printers={isDirect ? printers : null}
              paper={paper}
            />
            <div role="alert" className="empty:hidden">
              {(failure || documentProblem) && (
                <Notice
                  tone="danger"
                  title={t(failure ? 'print.failed' : 'convert.noPreview')}
                  text={failure ?? t(`error.${documentProblem}`)}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
