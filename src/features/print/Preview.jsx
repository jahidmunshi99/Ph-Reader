/**
 * @file Shows a side of paper as it will be printed, with the edges that the printer cannot reach.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../../components/common/Button.jsx';
import { logProblem } from '../../services/native/log.js';
import { writePageRanges } from '../../services/pdf/page-ranges.js';
import { drawSheet, layOutPages } from '../../services/print/sheet-picture.js';

/** Enough for its size, also on sharp screens. */
const DPI = 90;

/**
 * @typedef {import('../../services/print/layout.js').Arrangement} Arrangement
 * @typedef {import('../../services/print/sheet-picture.js').Content} Content
 */

/**
 * Draws the preview.
 *
 * @param {object} props
 * @param {import('../../services/pdf/engine.js').Pdf | null} props.pdf The document, when it is open.
 * @param {readonly number[][]} props.sheets The pages of every side of paper; can be empty.
 * @param {Arrangement} props.arrangement How they are put on paper.
 * @param {Content} props.content What is printed.
 * @returns {import('react').JSX.Element} The preview.
 */
export function Preview({ pdf, sheets, arrangement, content }) {
  const { t } = useTranslation();
  const [wanted, setWanted] = useState(0);
  const index = Math.max(0, Math.min(wanted, sheets.length - 1));
  const pages = sheets[index];
  const { picture, hasFailed } = usePicture(pdf, pages, arrangement, content);
  const isSeveral = arrangement.perSheet > 1;
  const place = { number: index + 1, count: sheets.length };
  return (
    <div className="flex min-w-0 flex-col items-center gap-4 rounded-card bg-surface-canvas p-4 max-compact:hidden">
      <div className="grid h-100 w-full place-items-center">
        {picture && (
          <div className="relative">
            <img
              src={picture.url}
              alt={t('print.preview', {
                count: pages?.length ?? 0,
                pages: writePageRanges(pages ?? []),
              })}
              className="max-h-100 max-w-full border border-line-divider bg-page-paper"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute border border-dashed border-line-control"
              style={picture.edges}
            />
          </div>
        )}
        {hasFailed && <p className="text-secondary">{t('print.noPreview')}</p>}
      </div>
      {sheets.length > 0 && (
        <div className="flex items-center gap-2 rounded-full border border-line-divider bg-surface-raised px-2 py-1 shadow-popover">
          <IconButton
            name={t('print.previous')}
            icon={ChevronLeft}
            onPress={() => setWanted(index - 1)}
            unavailableReason={index === 0 ? t('print.isFirst') : undefined}
          />
          <p role="status" className="font-semibold tabular-nums">
            {t(isSeveral ? 'print.sheetOf' : 'print.pageOf', place)}
          </p>
          <IconButton
            name={t('print.next')}
            icon={ChevronRight}
            onPress={() => setWanted(index + 1)}
            unavailableReason={index === sheets.length - 1 ? t('print.isLast') : undefined}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Draws a side of paper, and again when something about it changes.
 *
 * @param {import('../../services/pdf/engine.js').Pdf | null} pdf The document, when it is open.
 * @param {readonly number[] | undefined} pages The pages on it.
 * @param {Arrangement} arrangement How they are put on paper.
 * @param {Content} content What is printed.
 * @returns {{ picture: { url: string, edges: Record<string, string> } | null, hasFailed: boolean }} Its
 *   address and where the edges are. The last one stays until the next one is drawn.
 */
function usePicture(pdf, pages, arrangement, content) {
  const [state, setState] = useState(
    /** @type {ReturnType<typeof usePicture>} */ ({ picture: null, hasFailed: false }),
  );
  // The parent makes these anew each time, so only what is in them counts.
  const wanted = pages && JSON.stringify({ pages, arrangement, content });
  useEffect(() => {
    if (!pdf || !wanted) return undefined;
    const stop = new AbortController();
    const { signal } = stop;
    const draw = async () => {
      const { pages, arrangement, content } = JSON.parse(wanted);
      const layout = await layOutPages(pdf, pages, arrangement);
      const { canvas } = await drawSheet(pdf, pages, layout, content, DPI, signal);
      /** @type {Blob | null} */
      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve);
      });
      canvas.width = 0;
      signal.throwIfAborted();
      if (!blob) throw new Error('the preview has no picture');
      const { left, top, right, bottom } = layout.margins;
      const part = (/** @type {number} */ size, /** @type {number} */ whole) =>
        `${(size / whole) * 100}%`;
      const edges = {
        left: part(left, layout.width),
        right: part(right, layout.width),
        top: part(top, layout.height),
        bottom: part(bottom, layout.height),
      };
      setState({ picture: { url: URL.createObjectURL(blob), edges }, hasFailed: false });
    };
    draw().catch((error) => {
      if (signal.aborted) return;
      setState({ picture: null, hasFailed: true });
      void logProblem('print preview', error);
    });
    return () => stop.abort();
  }, [pdf, wanted]);
  const url = state.picture?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return pages ? state : { picture: null, hasFailed: false };
}
