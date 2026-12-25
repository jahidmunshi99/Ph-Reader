/**
 * @file Exports pages as images (S18). The first page is shown as it will be.
 */
import { Image } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox, SegmentedChoice } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Select, TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { nameFor, stemOf } from '../../services/export/names.js';
import { drawPageFile, pageSize, sizeOf } from '../../services/export/page-pictures.js';
import { logProblem } from '../../services/native/log.js';
import { exportImages } from '../../stores/export-store.js';
import { showDialog } from '../../stores/window-store.js';
import { formatSize } from '../../utils/format-size.js';
import { usePagesChoice } from './PagesChoice.jsx';
import { useSaveIn } from './SaveIn.jsx';
import { useChanged } from './use-changed.js';

/** @typedef {import('../../services/export/page-pictures.js').Look} Look */

const DENSITIES = /** @type {const} */ (['150', '300', '600']);
/** The preview has fewer pixels, which is enough for its size. */
const PREVIEW_DPI = 100;
/** Files grow more slowly than the number of pixels, because edges stay as sharp. */
const GROWTH = 1.5;
/** Names that are listed. */
const LISTED = 2;

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function ImagesDialog({ document }) {
  const { t, i18n } = useTranslation();
  const { id, name, pageCount } = document;
  const { pages, choice } = usePagesChoice(document);
  const { folder, saveIn } = useSaveIn(id);
  const { pdf, problem } = useChanged(id);
  const [format, setFormat] = useState(/** @type {Look['format']} */ ('png'));
  const [color, setColor] = useState(/** @type {'full' | 'gray'} */ ('full'));
  const [density, setDensity] = useState(/** @type {(typeof DENSITIES)[number]} */ ('300'));
  const [hasComments, setHasComments] = useState(true);
  const [pattern, setPattern] = useState(`${stemOf(name)}-{page}`);

  const isGray = color === 'gray';
  const dpi = Number(density);
  const first = pages?.[0] ?? null;
  const preview = usePreview(pdf, first, { format, isGray, hasComments });
  const count = pages?.length ?? 0;
  const pixels = preview && sizeOf(preview.page, dpi);
  const ending = format === 'png' ? 'png' : 'jpg';
  const names = (pages ?? [])
    .slice(0, LISTED)
    .map((page) => `${nameFor(pattern || stemOf(name), page, pageCount)}.${ending}`);
  const bytes = preview && preview.bytes * (dpi / PREVIEW_DPI) ** GROWTH * count;

  const close = () => showDialog(null);
  const start = () => {
    if (!pages) return;
    const look = { format, isGray, dpi, hasComments };
    void exportImages(document, { pages, pattern, folder, look });
  };
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.images.title')}
      icon={Image}
      width="large"
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {count > 0 && t('convert.images.about', { count })}
          </p>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button
            look="primary"
            onPress={start}
            unavailableReason={count > 0 ? undefined : t('convert.noPages')}
          >
            {t('convert.images.start', { count })}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 compact:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-4">
          {choice}
          <div className="flex flex-wrap gap-x-6 gap-y-4">
            <div>
              <p aria-hidden="true" className="mb-1.5 font-semibold">
                {t('convert.images.format')}
              </p>
              <SegmentedChoice
                name={t('convert.images.format')}
                value={format}
                onChange={setFormat}
                options={[
                  { value: 'png', label: 'PNG' },
                  { value: 'jpeg', label: 'JPEG' },
                ]}
              />
            </div>
            <div>
              <p aria-hidden="true" className="mb-1.5 font-semibold">
                {t('convert.images.color')}
              </p>
              <Select
                name={t('convert.images.color')}
                value={color}
                onChange={setColor}
                options={[
                  { value: 'full', label: t('convert.images.full') },
                  { value: 'gray', label: t('convert.images.gray') },
                ]}
              />
            </div>
          </div>
          <div>
            <p aria-hidden="true" className="mb-1.5 font-semibold">
              {t('convert.images.density')}
            </p>
            <SegmentedChoice
              name={t('convert.images.density')}
              value={density}
              onChange={setDensity}
              options={DENSITIES.map((value) => ({
                value,
                label: t(`convert.images.densityOf.${value}`),
              }))}
            />
            <p className="mt-1.5 text-small text-secondary">
              {pixels
                ? t('convert.images.pixels', {
                    dpi: Math.round(pixels.dpi),
                    width: pixels.width,
                    height: pixels.height,
                  })
                : t('convert.images.dpi', { dpi })}
            </p>
          </div>
          <Checkbox isChecked={hasComments} onChange={setHasComments}>
            {t('convert.images.comments')}
          </Checkbox>
          {saveIn}
          <TextField
            label={t('convert.names')}
            value={pattern}
            onChange={setPattern}
            help={t('convert.namesHelp')}
          />
          {problem && (
            <Notice tone="danger" title={t('convert.noPreview')} text={t(`error.${problem}`)} />
          )}
        </div>
        <div className="flex min-w-0 flex-col items-center gap-3 rounded-card bg-surface-canvas p-4 max-compact:hidden">
          <div className="grid h-72 w-full place-items-center">
            {preview && (
              <img
                src={preview.url}
                alt={t('convert.images.preview', { page: first })}
                className="max-h-72 max-w-full border border-line-divider bg-page-paper"
              />
            )}
          </div>
          {first && (
            <p className="font-semibold">{t('convert.images.shown', { page: first, count })}</p>
          )}
          <ul className="w-full text-small">
            {names.map((file) => (
              <li key={file} className="truncate">
                <bdi>{file}</bdi>
              </li>
            ))}
            {count > LISTED && <li>{t('convert.more', { count: count - LISTED })}</li>}
          </ul>
          {bytes !== null && count > 0 && (
            <p className="w-full font-semibold">
              {t('convert.images.size', { size: formatSize(bytes, i18n.language) })}
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Draws a page as it will be, but smaller.
 *
 * @param {import('../../services/pdf/engine.js').Pdf | null} pdf The document, when it is open.
 * @param {number | null} position The page, or null for none.
 * @param {Omit<Look, 'dpi'>} look How it looks.
 * @returns {{ url: string, bytes: number, page: { width: number, height: number } } | null} Its
 *   address, the length of the file, and the size of the page in points.
 */
function usePreview(pdf, position, { format, isGray, hasComments }) {
  const [preview, setPreview] = useState(/** @type {ReturnType<typeof usePreview>} */ (null));
  useEffect(() => {
    if (!pdf || !position) return undefined;
    const stop = new AbortController();
    const draw = async () => {
      const look = { format, isGray, hasComments, dpi: PREVIEW_DPI };
      const [page, file] = await Promise.all([
        pageSize(pdf, position),
        drawPageFile(pdf, position, look, stop.signal),
      ]);
      const url = URL.createObjectURL(new Blob([file], { type: `image/${format}` }));
      setPreview({ url, bytes: file.length, page });
    };
    draw().catch((error) => {
      if (stop.signal.aborted) return;
      setPreview(null);
      void logProblem('export preview', error);
    });
    return () => stop.abort();
  }, [pdf, position, format, isGray, hasComments]);
  const url = preview?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return position ? preview : null;
}
