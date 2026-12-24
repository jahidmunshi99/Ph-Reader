/**
 * @file Asks before redactions are applied (S15), and shows what the check of the new file found.
 */
import { Check, RectangleHorizontal, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { useRedactStore } from '../../stores/redact-store.js';
import { showDialog } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { marksInPlace, redact } from './redact-actions.js';

/** Leftovers that are listed one by one. */
const LISTED = 5;

/**
 * Asks before the new file is made.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function RedactDialog({ document: { id, name } }) {
  const { t } = useTranslation();
  const also = useRedactStore((state) => state.also);
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const [isReportWanted, setIsReportWanted] = useState(true);
  const [isFlat, setIsFlat] = useState(false);
  // Pages that turned out to need it.
  const [needed, setNeeded] = useState(/** @type {number[]} */ ([]));
  const [isWriting, setIsWriting] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  useEffect(() => void startEdits(id), [id]);

  const marks = marksInPlace(id);
  const file = t('redact.file', { name: name.replace(/\.pdf$/i, '') });
  const extras = /** @type {const} */ (['comments', 'metadata', 'hidden']).filter(
    (key) => also[key],
  );
  const close = () => {
    if (!isWriting) showDialog(null);
  };
  const apply = async () => {
    setIsWriting(true);
    setProblem(null);
    try {
      const marked = isFlat ? marks.map(({ position }) => position) : [];
      const flat = [...new Set([...marked, ...needed])];
      setNeeded(await redact(id, file, { flat, isReportWanted }));
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      void logProblem('redact', error);
    }
    setIsWriting(false);
  };
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('redact.apply', { count: marks.length })}
      icon={RectangleHorizontal}
      width="medium"
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {isWriting && t('redact.writing')}
          </p>
          {!isWriting && (
            <>
              <Button autoFocus onPress={close}>
                {t('control.cancel')}
              </Button>
              <Button look="danger" onPress={() => void apply()}>
                {t(needed.length > 0 ? 'redact.applyPictures' : 'redact.applyNow')}
              </Button>
            </>
          )}
        </>
      }
    >
      <p className="mb-3 text-secondary">{t('redact.forGood')}</p>
      <ul className="flex flex-col gap-2.5">
        <Fact>{t('redact.deleted', { count: marks.length })}</Fact>
        {extras.map((key) => (
          <Fact key={key}>{t(`redact.alsoGone.${key}`)}</Fact>
        ))}
        <Fact>{t('redact.savedAs', { file })}</Fact>
        <Fact>{t('redact.stays')}</Fact>
        {isSigned && <Fact isWarning>{t('redact.signed')}</Fact>}
      </ul>
      <div className="mt-4 flex flex-col gap-1.5">
        <Checkbox isChecked={isReportWanted} onChange={setIsReportWanted}>
          {t('redact.wantReport')}
        </Checkbox>
        <p className="ml-6 text-small text-secondary">{t('redact.alwaysChecked')}</p>
        <Checkbox isChecked={isFlat} onChange={setIsFlat}>
          {t('redact.flat')}
        </Checkbox>
        <p className="ml-6 text-small text-secondary">{t('redact.flatText')}</p>
      </div>
      <div role="alert" className="mt-3 empty:hidden">
        {needed.length > 0 && !problem && (
          <Notice
            tone="warning"
            title={t('redact.needsPictures', {
              count: needed.length,
              pages: writePageRanges(needed),
            })}
            text={t('redact.needsPicturesText')}
          />
        )}
        {problem && (
          <Notice tone="danger" title={t('protect.failed')} text={t(`error.${problem}`)} />
        )}
      </div>
    </Dialog>
  );
}

/**
 * Looks through the new file and shows what was found. The person sees it when they asked for it, or
 * when there is something that they should know.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function RedactReport() {
  const { t } = useTranslation();
  const report = useRedactStore((state) => state.report);
  const id = report?.id;
  const state = useDocumentsStore(({ documents }) => documents.find((it) => it.id === id)?.state);
  const [found, setFound] = useState(
    /** @type {Awaited<ReturnType<typeof import('../../services/pdf/redaction.js').findLeftovers>> | null} */ (
      null
    ),
  );
  const [hasFailed, setHasFailed] = useState(false);
  const isReady = state === 'ready';
  const isGone = !report || !state || state === 'locked';
  useEffect(() => {
    if (!isReady || !id) return undefined;
    let isWanted = true;
    const check = async () => {
      const [{ getPdf }, { findLeftovers }] = await Promise.all([
        import('../../services/pdf/engine.js'),
        import('../../services/pdf/redaction.js'),
      ]);
      const pdf = getPdf(id);
      if (!pdf) throw new Error('The document is closed');
      const texts = useRedactStore.getState().report?.marks.map(({ text }) => text) ?? [];
      const result = await findLeftovers(
        pdf,
        texts.filter((text) => text !== null),
      );
      if (isWanted) setFound(result);
    };
    check().catch((error) => {
      if (isWanted) setHasFailed(true);
      void logProblem('redaction check', error);
    });
    return () => {
      isWanted = false;
    };
  }, [isReady, id]);

  const isOver = found !== null || hasFailed || state === 'failed';
  const hasNews =
    hasFailed ||
    state === 'failed' ||
    (found !== null && found.leftovers.length + found.attachments > 0) ||
    (report?.removed.samePictureOn.length ?? 0) > 0;
  const isSilent = isGone || (isOver && !report.isWanted && !hasNews);
  useEffect(() => {
    if (isSilent) close();
  }, [isSilent]);
  if (isSilent || (!isOver && !report.isWanted)) return null;

  const { removed, marks, also, isSigned, name } = report;
  const counts = /** @type {const} */ (['letters', 'pictures', 'drawings', 'annotations'])
    .filter((key) => removed[key] > 0)
    .map((key) => t(`redact.removed.${key}`, { count: removed[key] }));
  const leftovers = found?.leftovers ?? [];
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t(isOver ? 'redact.checked' : 'redact.checking')}
      icon={ShieldCheck}
      width="medium"
      actions={
        <Button look="primary" onPress={close}>
          {t('control.close')}
        </Button>
      }
    >
      <p className="mb-3 break-words text-secondary">{name}</p>
      <ul className="flex flex-col gap-2.5">
        <Fact detail={counts.join(' · ')}>{t('redact.nothingLeft', { count: marks.length })}</Fact>
        {also.metadata && <Fact>{t('redact.alsoGone.metadata')}</Fact>}
        {also.hidden && <Fact>{t('redact.alsoGone.hidden')}</Fact>}
        <Fact>{t('redact.stays')}</Fact>
        {found && leftovers.length === 0 && marks.some(({ text }) => text) && (
          <Fact>{t('redact.nowhereElse')}</Fact>
        )}
        {leftovers.slice(0, LISTED).map(({ words, pages, places }) => (
          <Fact
            key={words}
            isWarning
            detail={[
              pages.length > 0 &&
                t('redact.onPages', { count: pages.length, pages: writePageRanges(pages) }),
              ...places.map((place) => t(`redact.in.${place}`)),
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            {t('redact.elsewhere', { words })}
          </Fact>
        ))}
        {leftovers.length > LISTED && (
          <Fact isWarning>{t('redact.elsewhereMore', { count: leftovers.length - LISTED })}</Fact>
        )}
        {removed.samePictureOn.length > 0 && (
          <Fact isWarning>
            {t('redact.samePicture', {
              count: removed.samePictureOn.length,
              pages: writePageRanges(removed.samePictureOn),
            })}
          </Fact>
        )}
        {found && found.attachments > 0 && (
          <Fact isWarning>{t('redact.attachments', { count: found.attachments })}</Fact>
        )}
        {isSigned && <Fact isWarning>{t('redact.signed')}</Fact>}
        {(hasFailed || state === 'failed') && <Fact isWarning>{t('redact.notChecked')}</Fact>}
      </ul>
      {leftovers.length > 0 && <p className="mt-3 text-secondary">{t('redact.markMore')}</p>}
    </Dialog>
  );
}

function close() {
  useRedactStore.setState({ report: null });
  showDialog(null);
}

/**
 * One line with a sign for whether it is good.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children The words.
 * @param {string} [props.detail] A second line.
 * @param {boolean} [props.isWarning] Whether the person should look at it.
 * @returns {import('react').JSX.Element} The line.
 */
function Fact({ children, detail, isWarning }) {
  const { t } = useTranslation();
  const Sign = isWarning ? TriangleAlert : Check;
  return (
    <li className="flex items-start gap-2.5">
      <span
        className={classNames(
          'grid size-5 shrink-0 place-content-center rounded-full',
          isWarning ? 'bg-warning-soft text-warning-base' : 'bg-success-soft text-success-base',
        )}
      >
        <Sign size={13} aria-hidden="true" />
      </span>
      <span className="min-w-0 break-words">
        <span className="font-semibold">
          {isWarning && <span className="sr-only">{t('redact.note')} </span>}
          {children}
        </span>
        {detail && <span className="block text-small text-secondary">{detail}</span>}
      </span>
    </li>
  );
}
