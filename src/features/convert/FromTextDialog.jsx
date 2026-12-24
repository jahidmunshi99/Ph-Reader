/**
 * @file Makes a PDF from a file with nothing but words (S18).
 */
import { FileType, FolderOpen } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { SegmentedChoice } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { NumberField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { stemOf } from '../../services/export/names.js';
import { placeWords, readWords } from '../../services/export/new-pages.js';
import {
  BASELINE,
  foreignSign,
  letterStyle,
  LINE_HEIGHT,
  measure,
  PADDING,
} from '../../services/marks/text.js';
import { createDocument } from '../../services/native/conversion.js';
import { logProblem } from '../../services/native/log.js';
import { addDocuments } from '../../stores/documents-store.js';
import { showDialog } from '../../stores/window-store.js';
import { formatSize } from '../../utils/format-size.js';
import { readWhole, useMaterials } from './use-materials.js';

/** Longer texts make the window wait for too long. */
const LARGEST = 2_000_000;
/** In step with `MOST_PAGES` in `src-tauri/src/helper/creating.rs`. */
const MOST_PAGES = 10_000;
const FONTS = /** @type {const} */ (['sans', 'serif', 'mono']);

/**
 * Draws the dialog.
 *
 * @returns {import('react').JSX.Element} The dialog.
 */
export function FromTextDialog() {
  const { t, i18n } = useTranslation();
  const { pick, drop } = useMaterials();
  const [file, setFile] = useState(
    /** @type {(import('./use-materials.js').Material & { text: string }) | null} */ (null),
  );
  const [font, setFont] = useState(/** @type {(typeof FONTS)[number]} */ ('sans'));
  const [size, setSize] = useState(11);
  const [paper, setPaper] = useState(/** @type {'a4' | 'letter'} */ ('a4'));
  const [isTooLarge, setIsTooLarge] = useState(false);
  const [isMaking, setIsMaking] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));

  const foreign = useMemo(() => file && foreignSign(file.text.replaceAll('\f', '')), [file]);
  // Long texts take a moment, and the choices must answer at once.
  const look = useDeferredValue(useMemo(() => ({ font, size, paper }), [font, size, paper]));
  const pages = useMemo(
    () =>
      file && !foreign
        ? placeWords(file.text, look, (words) => measure(words, look.size, { font: look.font }))
        : [],
    [file, foreign, look],
  );
  const isEmpty = file !== null && file.text.trim() === '';

  const showFailure = (/** @type {unknown} */ error) => {
    setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
    void logProblem('text to PDF', error);
  };
  const choose = async () => {
    setProblem(null);
    try {
      const { documents, failures } = await pick('text');
      if (failures[0]) setProblem(failures[0].code);
      const [next] = documents;
      if (!next) return;
      setIsTooLarge(next.size > LARGEST);
      const text = next.size > LARGEST ? null : readWords(await readWhole(next));
      if (file) drop(file.id);
      if (text === null) drop(next.id);
      setFile(text === null ? null : { ...next, text });
    } catch (error) {
      showFailure(error);
    }
  };
  const close = () => {
    if (!isMaking) showDialog(null);
  };
  const make = async () => {
    if (!file) return;
    setIsMaking(true);
    setProblem(null);
    try {
      const opened = await createDocument(
        file.id,
        pages.map(({ page }) => page),
        // An empty page has nothing on it.
        pages.flatMap(({ object }) => (object.lines?.some(Boolean) ? [object] : [])),
        `${stemOf(file.name)}.pdf`,
      );
      if (opened.documents.length > 0) {
        showDialog(null);
        addDocuments(opened);
        return;
      }
    } catch (error) {
      showFailure(error);
    }
    setIsMaking(false);
  };

  const count = pages.length;
  const reason = !file
    ? t('convert.fromText.needsFile')
    : foreign
      ? t('convert.fromText.foreignShort')
      : isEmpty
        ? t('convert.fromText.empty')
        : count > MOST_PAGES
          ? t('convert.fromText.tooMany', { count: MOST_PAGES })
          : undefined;
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.fromText.title')}
      icon={FileType}
      width="large"
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {isMaking
              ? t('convert.making')
              : count > 0 && !isEmpty && t('convert.pageCount', { count })}
          </p>
          {!isMaking && (
            <>
              <Button onPress={close}>{t('control.cancel')}</Button>
              <Button look="primary" onPress={() => void make()} unavailableReason={reason}>
                {t('convert.make')}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="grid gap-6 compact:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <Button icon={FolderOpen} autoFocus onPress={() => void choose()}>
              {t(file ? 'convert.other' : 'convert.fromText.choose')}
            </Button>
            <p className="max-w-full truncate text-secondary">
              {file ? (
                <>
                  <bdi className="font-semibold text-primary">{file.name}</bdi>
                  {` · ${formatSize(file.size, i18n.language)}`}
                </>
              ) : (
                t('convert.fromText.about')
              )}
            </p>
          </div>
          <div>
            <p aria-hidden="true" className="mb-1.5 font-semibold">
              {t('convert.fromText.font')}
            </p>
            <SegmentedChoice
              name={t('convert.fromText.font')}
              value={font}
              onChange={setFont}
              options={FONTS.map((value) => ({
                value,
                label: t(`convert.fromText.fontOf.${value}`),
              }))}
            />
          </div>
          <div className="flex w-32">
            <NumberField
              label={t('convert.fromText.size')}
              unit={t('convert.fromText.unit')}
              value={size}
              least={6}
              most={36}
              onChange={setSize}
            />
          </div>
          <div>
            <p aria-hidden="true" className="mb-1.5 font-semibold">
              {t('convert.paper')}
            </p>
            <SegmentedChoice
              name={t('convert.paper')}
              value={paper}
              onChange={setPaper}
              options={[
                { value: 'a4', label: t('convert.paperOf.a4') },
                { value: 'letter', label: t('convert.paperOf.letter') },
              ]}
            />
          </div>
          <div role="alert" className="flex flex-col gap-2 empty:hidden">
            {foreign && (
              <Notice
                tone="warning"
                title={t('convert.fromText.foreign', { sign: foreign })}
                text={t('convert.fromText.foreignText')}
              />
            )}
            {isTooLarge && (
              <Notice
                tone="warning"
                title={t('convert.fromText.tooLarge')}
                text={t('convert.fromText.tooLargeText', {
                  size: formatSize(LARGEST, i18n.language),
                })}
              />
            )}
            {problem && (
              <Notice tone="danger" title={t('convert.notMade')} text={t(`error.${problem}`)} />
            )}
          </div>
        </div>
        <div className="grid min-h-80 place-items-center rounded-card bg-surface-canvas p-4 max-compact:hidden">
          {pages[0] && !isEmpty && <FirstPage page={pages[0]} />}
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Shows the first page as it will be.
 *
 * @param {object} props
 * @param {ReturnType<typeof placeWords>[number]} props.page The page with its words.
 * @returns {import('react').JSX.Element} The picture.
 */
function FirstPage({ page: { page, object } }) {
  const { t } = useTranslation();
  const { rect, lines = [], fontSize = 11, font } = object;
  const { width, height } = page;
  return (
    <svg
      role="img"
      aria-label={t('convert.fromText.preview')}
      viewBox={`0 0 ${width} ${height}`}
      className="max-h-80 max-w-full border border-line-divider bg-page-paper"
    >
      {lines.map((line, index) => (
        <text
          key={index}
          x={rect[0] + PADDING}
          y={height - rect[3] + PADDING + (index * LINE_HEIGHT + BASELINE) * fontSize}
          fontSize={fontSize}
          style={{ ...letterStyle({ font }), whiteSpace: 'pre' }}
        >
          {line}
        </text>
      ))}
    </svg>
  );
}
