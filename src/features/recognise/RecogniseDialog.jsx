/**
 * @file Asks how to recognize the text of a document (S12): languages, pages, result and quality.
 */
import { ScanText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox, RadioGroup, SegmentedChoice } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { LANGUAGES } from '../../services/native/recognition.js';
import { readPageRanges, writePageRanges } from '../../services/pdf/page-ranges.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { startJob, useRecogniseStore } from '../../stores/recognise-store.js';
import { showDialog, useWindowStore } from '../../stores/window-store.js';
import { shownDocument } from '../reader/reader-actions.js';

/** @typedef {import('../../services/native/recognition.js').Language} Language */

const QUALITIES = /** @type {const} */ (['fast', 'balanced', 'best']);

/**
 * Draws the dialog when it is open.
 *
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export function RecogniseDialog() {
  const isOpen = useWindowStore((state) => state.dialog === 'recognise');
  // Draws again when the document changes.
  useDocumentsStore();
  const document = isOpen ? shownDocument() : null;
  return document && <Choices key={document.id} document={document} />;
}

/**
 * Finds the scanned pages of a document.
 *
 * @param {number} id The document.
 * @returns {number[] | null} The pages, or null while it looks for them.
 */
function useScans(id) {
  const [scans, setScans] = useState(/** @type {number[] | null} */ (null));
  useEffect(() => {
    const stop = new AbortController();
    const look = async () => {
      const { findScans } = await import('../../services/pdf/recognition.js');
      setScans(await findScans(id, stop.signal));
    };
    look().catch((error) => {
      if (stop.signal.aborted) return;
      setScans([]);
      void logProblem('scans', error);
    });
    return () => stop.abort();
  }, [id]);
  return scans;
}

/**
 * Draws the choices.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
function Choices({ document }) {
  const { t } = useTranslation();
  const { id, pageCount, view, mayEdit, mayExtract } = document;
  const wished = useRecogniseStore((state) => state.wishedPages);
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const scans = useScans(id);
  const [languages, setLanguages] = useState(/** @type {Language[]} */ (['english']));
  const [choice, setChoice] = useState(
    /** @type {'scans' | 'current' | 'range'} */ (wished ? 'range' : 'scans'),
  );
  const [range, setRange] = useState(wished ? writePageRanges(wished) : '');
  const [result, setResult] = useState(/** @type {'pdf' | 'text'} */ (mayEdit ? 'pdf' : 'text'));
  const [quality, setQuality] = useState(/** @type {(typeof QUALITIES)[number]} */ ('balanced'));
  useEffect(() => void startEdits(id), [id]);

  const pages = {
    scans: () => scans,
    current: () => [view.page],
    range: () => readPageRanges(range, pageCount),
  }[choice]();
  const reasonOfPages = {
    scans: scans ? 'recognise.noScans' : 'recognise.wait',
    current: '',
    range: 'recognise.noPages',
  }[choice];
  const reason =
    languages.length === 0
      ? 'recognise.noLanguage'
      : !pages || pages.length === 0
        ? reasonOfPages
        : result === 'pdf' && !mayEdit
          ? 'recognise.editForbidden'
          : result === 'text' && !mayExtract
            ? 'recognise.copyForbidden'
            : null;

  const close = () => showDialog(null);
  const start = () => {
    if (!pages) return;
    close();
    void startJob(document, { languages, pages, result, quality });
  };
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('recognise.title')}
      icon={ScanText}
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button
            look="primary"
            autoFocus
            onPress={start}
            unavailableReason={reason ? t(reason) : undefined}
          >
            {t('recognise.start')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <fieldset>
          <legend className="mb-1.5 font-semibold">{t('recognise.languages')}</legend>
          <div className="flex gap-8">
            {LANGUAGES.map((language) => (
              <Checkbox
                key={language}
                isChecked={languages.includes(language)}
                onChange={(isOn) =>
                  // In the order of the list, because the first one is the main one.
                  setLanguages((now) =>
                    LANGUAGES.filter((item) => (item === language ? isOn : now.includes(item))),
                  )
                }
              >
                {t(`recognise.language.${language}`)}
              </Checkbox>
            ))}
          </div>
        </fieldset>
        <div>
          <RadioGroup
            name={t('recognise.pages')}
            value={choice}
            onChange={setChoice}
            options={[
              {
                value: 'scans',
                label: scans
                  ? t('recognise.scans', { count: scans.length })
                  : t('recognise.scansLooking'),
              },
              { value: 'current', label: t('recognise.current', { page: view.page }) },
              { value: 'range', label: t('recognise.range') },
            ]}
          />
          {choice === 'range' && (
            <div className="mt-1 ml-6">
              <TextField
                label={t('recognise.rangeLabel')}
                value={range}
                onChange={setRange}
                help={t('recognise.rangeHelp')}
                error={
                  range && !pages ? t('recognise.rangeWrong', { count: pageCount }) : undefined
                }
              />
            </div>
          )}
        </div>
        <RadioGroup
          name={t('recognise.result')}
          value={result}
          onChange={setResult}
          options={[
            { value: 'pdf', label: t('recognise.resultPdf') },
            { value: 'text', label: t('recognise.resultText') },
          ]}
        />
        <div>
          <p aria-hidden="true" className="mb-1.5 font-semibold">
            {t('recognise.quality')}
          </p>
          <SegmentedChoice
            name={t('recognise.quality')}
            value={quality}
            onChange={setQuality}
            options={QUALITIES.map((value) => ({
              value,
              label: t(`recognise.qualityOf.${value}`),
            }))}
          />
          <p className="mt-1.5 text-small text-secondary">
            {t(`recognise.qualityAbout.${quality}`)}
          </p>
        </div>
        {isSigned && result === 'pdf' && (
          <Notice tone="warning" title={t('recognise.signed')} text={t('recognise.signedText')} />
        )}
        <Notice tone="info" title={t('recognise.here')} text={t('recognise.hereText')} />
      </div>
    </Dialog>
  );
}
