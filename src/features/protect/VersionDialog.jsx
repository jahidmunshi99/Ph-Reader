/**
 * @file Shows an earlier revision of the file, alone or beside the last one with what was changed
 * (S16). The open document stays as it is.
 */
import { ChevronLeft, ChevronRight, ChevronsRight, History, Layers } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { openVersion } from '../../services/pdf/engine.js';
import { drawPage } from '../../services/pdf/version-page.js';
import { passwordOf } from '../../stores/loading.js';
import { writeChanges } from './signature-words.js';

/**
 * @typedef {import('../../services/pdf/engine.js').Pdf} Pdf
 * @typedef {import('../../services/native/signatures.js').Changed} Changed
 */

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {import('../../services/native/signatures.js').Signatures} props.found Its revisions.
 * @param {number} props.revision Which one is shown.
 * @param {import('../../services/native/signatures.js').Signature | null} props.signature The
 *   signature that signs it, to compare it with the last revision; null to show it alone.
 * @param {() => void} props.onClose Closes it.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function VersionDialog({ id, found: { revisions }, revision, signature, onClose }) {
  const { t, i18n } = useTranslation();
  const changed = signature?.changed ?? null;
  const last = revisions.length - 1;
  const old = useVersion(id, revisions[revision]?.end ?? 0);
  const now = useVersion(id, signature ? (revisions[last]?.end ?? 0) : 0);
  // It begins where something is different.
  const [page, setPage] = useState(() => (changed ? (pagesOf(changed)[0] ?? 1) : 1));
  const count = Math.max(old.pdf?.numPages ?? 1, now.pdf?.numPages ?? 1);
  const others = changed ? pagesOf(changed).filter((other) => other <= count) : [];
  const next = others.find((other) => other > page) ?? others[0];
  const numbers = { from: revision + 1, to: last + 1 };
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={
        signature
          ? t('signatures.compare', numbers)
          : t('signatures.version', { number: numbers.from })
      }
      icon={signature ? Layers : History}
      width="large"
      actions={
        <>
          <div className="mr-auto flex items-center gap-1.5">
            <IconButton
              name={t('signatures.previousPage')}
              icon={ChevronLeft}
              unavailableReason={page <= 1 ? t('signatures.firstPage') : undefined}
              onPress={() => setPage(page - 1)}
            />
            <span role="status">{t('signatures.pageOf', { page, count })}</span>
            <IconButton
              name={t('signatures.nextPage')}
              icon={ChevronRight}
              unavailableReason={page >= count ? t('signatures.lastPage') : undefined}
              onPress={() => setPage(page + 1)}
            />
            {/* It stays when there is nothing to go to, so that the focus stays in the dialog. */}
            {next !== undefined && (
              <IconButton
                name={t('signatures.nextChange')}
                icon={ChevronsRight}
                unavailableReason={next === page ? t('signatures.onlyChange') : undefined}
                onPress={() => setPage(next)}
              />
            )}
          </div>
          <Button onPress={onClose}>{t('control.close')}</Button>
        </>
      }
    >
      {signature && (
        <p className="mb-3">
          <span className="font-semibold">{t('signatures.check.changes')}: </span>
          {writeChanges(changed, t, i18n.language)}
        </p>
      )}
      <div className="flex gap-4">
        <Page
          version={old}
          page={page}
          title={t('signatures.version', { number: numbers.from })}
          places={[]}
        />
        {signature && (
          <Page
            version={now}
            page={page}
            title={t('signatures.lastVersion', { number: numbers.to })}
            places={changed?.places ?? []}
            isDifferent={changed?.pages.includes(page)}
          />
        )}
      </div>
    </Dialog>
  );
}

/**
 * Lists the pages where something is different.
 *
 * @param {Changed} changed The changes.
 * @returns {number[]} The pages in order.
 */
function pagesOf({ pages, places }) {
  return [...new Set([...pages, ...places.map(({ page }) => page)])].sort((a, b) => a - b);
}

/**
 * Opens a version while the dialog is shown.
 *
 * @param {number} id The document.
 * @param {number} end Where the version ends; 0 for none.
 * @returns {{ pdf: Pdf | null, hasFailed: boolean }} The version when it is ready.
 */
function useVersion(id, end) {
  const [state, setState] = useState(
    /** @type {{ pdf: Pdf | null, hasFailed: boolean }} */ ({ pdf: null, hasFailed: false }),
  );
  useEffect(() => {
    if (end === 0) return undefined;
    let isWanted = true;
    const { ready, close } = openVersion(id, end, passwordOf(id));
    ready.then(
      (pdf) => {
        if (isWanted) setState({ pdf, hasFailed: false });
      },
      (error) => {
        if (!isWanted) return;
        setState({ pdf: null, hasFailed: true });
        void logProblem('version', error);
      },
    );
    return () => {
      isWanted = false;
      void close();
    };
  }, [id, end]);
  return state;
}

/**
 * One page of a version.
 *
 * @param {object} props
 * @param {{ pdf: Pdf | null, hasFailed: boolean }} props.version The version.
 * @param {number} props.page Which page, from 1.
 * @param {string} props.title What it is.
 * @param {Changed['places']} props.places What is outlined.
 * @param {boolean} [props.isDifferent] Whether the content of the page was changed.
 * @returns {import('react').JSX.Element} The page.
 */
function Page({ version: { pdf, hasFailed }, page, title, places, isDifferent }) {
  const { t } = useTranslation();
  const holder = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [boxes, setBoxes] = useState(/** @type {import('react').CSSProperties[]} */ ([]));
  const [problem, setProblem] = useState(false);
  const isThere = pdf === null || page <= pdf.numPages;
  useEffect(() => {
    const element = holder.current;
    if (!pdf || !element || page > pdf.numPages) return undefined;
    const stop = new AbortController();
    const rects = places.filter((place) => place.page === page).map(({ rect }) => rect);
    drawPage(pdf, page, element.clientWidth, rects, stop.signal).then(
      ({ canvas, boxes: found }) => {
        if (stop.signal.aborted) return;
        element.replaceChildren(canvas);
        setBoxes(found);
        setProblem(false);
      },
      (error) => {
        if (stop.signal.aborted) return;
        setProblem(true);
        void logProblem('version', error);
      },
    );
    return () => stop.abort();
  }, [pdf, page, places]);
  return (
    <figure className="min-w-0 flex-1">
      <figcaption className="mb-1.5 text-small font-semibold">
        {title}
        {isDifferent && (
          <span className="font-normal text-warning-base"> · {t('signatures.pageChanged')}</span>
        )}
      </figcaption>
      {hasFailed || problem ? (
        <Notice tone="danger" title={t('signatures.noVersion')} text={t('error.PDF_UNREADABLE')} />
      ) : isThere ? (
        <div className="relative min-h-60 border border-line-divider bg-page-paper">
          <div
            ref={holder}
            role="img"
            aria-label={t('signatures.pageOfVersion', { page, title })}
          />
          {boxes.map((style, index) => (
            <span key={index} aria-hidden="true" style={style} className="added-place" />
          ))}
        </div>
      ) : (
        <p className="text-secondary">{t('signatures.noPage')}</p>
      )}
    </figure>
  );
}
