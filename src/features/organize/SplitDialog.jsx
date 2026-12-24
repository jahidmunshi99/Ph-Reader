/**
 * @file Makes several files from one (S10). The document itself never changes.
 */
import { CircleCheck, FolderOpen, SquareSplitHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { NumberField, TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { divideDocument, partsFolder, splitDocument } from '../../services/native/new-files.js';
import { readHeadings, toSections } from '../../services/pdf/outline.js';
import {
  divideAt,
  pagesBetween,
  readPageParts,
  writePageRanges,
} from '../../services/pdf/page-ranges.js';
import { sourceOf } from '../../stores/edits-store.js';
import { showDialog } from '../../stores/window-store.js';
import { formatSize, MEGABYTE } from '../../utils/format-size.js';
import { Thumbnail } from '../reader/Thumbnail.jsx';
import { useLoaded } from '../reader/use-loaded.js';

/** @typedef {'ranges' | 'every' | 'bookmarks' | 'size'} Way */

const WAYS = /** @type {const} */ (['ranges', 'every', 'bookmarks', 'size']);

/** In step with `MOST_PARTS` in `src-tauri/src/commands/new_files.rs`. */
const MOST_PARTS = 1000;

/** Parts that are listed; all are counted. */
const LISTED = 100;

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export default function SplitDialog({ document }) {
  const { t, i18n } = useTranslation();
  const { id, name, size, pageCount } = document;
  const [way, setWay] = useState(/** @type {Way} */ ('ranges'));
  const [ranges, setRanges] = useState('');
  const [every, setEvery] = useState(() => Math.max(1, Math.min(10, Math.ceil(pageCount / 2))));
  const [limit, setLimit] = useState(5);
  const [pattern, setPattern] = useState(t('split.defaultNames'));
  const [folder, setFolder] = useState('');
  const [isWriting, setIsWriting] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const [made, setMade] = useState(/** @type {string[] | null} */ (null));

  const headings = useLoaded(id, readHeadings, []);
  const sections = useMemo(
    () => toSections(headings ?? [], pageCount).filter(({ from }) => from !== null),
    [headings, pageCount],
  );
  const { lengths, isMeasuring, problem: notMeasured } = useLengths(id, limit, way === 'size');

  /** @type {{ pages: number[], title?: string }[] | null} */
  const parts = {
    ranges: () => readPageParts(ranges, pageCount)?.map((pages) => ({ pages })) ?? null,
    every: () =>
      divideAt(
        pagesBetween(1, pageCount).filter((page) => (page - 1) % every === 0),
        pageCount,
      ).map((pages) => ({ pages })),
    bookmarks: () =>
      sections.length === 0
        ? null
        : divideAt(
            sections.map(({ from }) => from ?? 1),
            pageCount,
          ).map((pages) => {
            const section = sections.find(({ from }) => from === pages[0]);
            const title = section?.isBeginning ? t('reader.beginning') : section?.title;
            return { pages, title };
          }),
    size: () => {
      let from = 1;
      return (
        lengths?.map((length) => {
          const pages = pagesBetween(from, from + length - 1);
          from += length;
          return { pages };
        }) ?? null
      );
    },
  }[way]();

  const showFailure = (/** @type {unknown} */ error) => {
    setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
    void logProblem('split', error);
  };
  useEffect(() => {
    partsFolder(id, false).then(setFolder, (error) => logProblem('split', error));
  }, [id]);

  const base = name.replace(/\.pdf$/i, '');
  const nameOf = (/** @type {number} */ index) =>
    `${(pattern.trim() || t('split.defaultNames'))
      .replaceAll('{name}', () => base)
      .replaceAll('{n}', String(index + 1))}.pdf`;
  const close = () => {
    if (!isWriting) showDialog(null);
  };
  const split = async () => {
    if (!parts) return;
    setIsWriting(true);
    setProblem(null);
    try {
      const files = parts.map(({ pages }, index) => ({ name: nameOf(index), pages }));
      setMade(await splitDocument(await sourceOf(id), files));
    } catch (error) {
      showFailure(error);
    }
    setIsWriting(false);
  };

  const count = parts?.length ?? 0;
  const reason =
    count === 0
      ? t('split.needsParts')
      : count > MOST_PARTS
        ? t('split.tooMany', { count: MOST_PARTS })
        : undefined;
  if (made) {
    return (
      <Dialog
        isOpen
        onClose={close}
        title={t('split.done', { count: made.length, folder })}
        icon={CircleCheck}
        actions={
          <Button look="primary" autoFocus onPress={close}>
            {t('control.close')}
          </Button>
        }
      >
        <ul className="max-h-60 list-disc overflow-y-auto pl-5 break-words">
          {made.map((file) => (
            <li key={file}>
              <bdi>{file}</bdi>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-secondary">{t('split.doneText', { name })}</p>
      </Dialog>
    );
  }
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('split.title', { name })}
      icon={SquareSplitHorizontal}
      width="large"
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {isWriting && t('split.writing')}
          </p>
          {!isWriting && (
            <>
              <Button onPress={close}>{t('control.cancel')}</Button>
              <Button look="primary" onPress={() => void split()} unavailableReason={reason}>
                {t('split.button', { count })}
              </Button>
            </>
          )}
        </>
      }
    >
      <p className="-mt-2 mb-2 text-secondary">
        {t('split.about', { count: pageCount, size: formatSize(size, i18n.language) })}
      </p>
      <Tabs
        selectedKey={way}
        onSelectionChange={(key) => {
          setWay(WAYS.find((item) => item === key) ?? 'ranges');
          setProblem(null);
        }}
      >
        <TabList
          aria-label={t('split.by')}
          className="flex flex-wrap gap-x-1 border-b border-line-divider"
        >
          {WAYS.map((item) => (
            <Tab
              key={item}
              id={item}
              className="focus-ring -mb-px cursor-default border-b-2 border-transparent px-3 py-2 text-secondary data-hovered:text-primary data-selected:border-accent-base data-selected:font-semibold data-selected:text-accent-base"
            >
              {t(`split.${item}`)}
            </Tab>
          ))}
        </TabList>
        <TabPanel id={way} className="flex flex-col gap-2 pt-3.5 outline-none">
          {way === 'ranges' && (
            <TextField
              label={t('split.rangesLabel')}
              value={ranges}
              onChange={setRanges}
              help={t('split.rangesHelp')}
              error={ranges && !parts ? t('split.rangesWrong', { count: pageCount }) : undefined}
            />
          )}
          {way === 'every' && (
            <div className="flex w-52">
              <NumberField
                label={t('split.everyLabel')}
                unit=""
                value={every}
                least={1}
                onChange={(value) => setEvery(Math.max(1, Math.round(value)))}
              />
            </div>
          )}
          {way === 'bookmarks' && (
            <p className="text-secondary">
              {t(sections.length > 0 ? 'split.bookmarksText' : 'split.noBookmarks')}
            </p>
          )}
          {way === 'size' && (
            <>
              <div className="flex w-52">
                <NumberField
                  label={t('split.sizeLabel')}
                  unit={t('split.sizeUnit')}
                  value={limit}
                  least={0.1}
                  onChange={setLimit}
                />
              </div>
              <p className="text-small text-secondary">{t('split.sizeText')}</p>
            </>
          )}
        </TabPanel>
      </Tabs>
      <p role="status" className="mt-3 font-semibold">
        {isMeasuring ? t('split.measuring') : t('split.result', { count })}
      </p>
      {parts && !isMeasuring && (
        <ul className="mt-1.5 flex max-h-56 flex-col gap-1.5 overflow-y-auto" tabIndex={-1}>
          {parts.slice(0, LISTED).map(({ pages, title }, index) => (
            <li
              key={index}
              className="flex items-center gap-2.5 rounded-control border border-line-divider px-2.5 py-1.5"
            >
              <Thumbnail
                id={id}
                page={pages[0] ?? 1}
                isCurrent={false}
                className="h-9 w-7 shrink-0"
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  <bdi>{nameOf(index)}</bdi>
                </span>
                <span className="block truncate text-small text-secondary">
                  {t('split.part', { count: pages.length, pages: writePageRanges(pages) })}
                  {title && ` · ${title}`}
                </span>
              </span>
            </li>
          ))}
          {parts.length > LISTED && (
            <li className="text-secondary">{t('split.more', { count: parts.length - LISTED })}</li>
          )}
        </ul>
      )}
      <div className="mt-3.5 grid grid-cols-[3fr_2fr] gap-3.5">
        <div className="flex min-w-0 flex-col gap-1">
          <span aria-hidden="true" className="text-small text-secondary">
            {t('split.saveTo')}
          </span>
          <Button
            icon={FolderOpen}
            className="min-w-0 justify-start"
            onPress={() => void partsFolder(id, true).then(setFolder, showFailure)}
          >
            <span className="sr-only">{t('split.saveTo')}</span>
            <span className="truncate">{folder}</span>
          </Button>
          <span className="text-small text-secondary">{t('split.noReplace')}</span>
        </div>
        <TextField
          label={t('split.names')}
          value={pattern}
          onChange={setPattern}
          help={t('split.namesHelp')}
        />
      </div>
      {document.isProtected && (
        <div className="mt-3">
          <Notice
            tone="warning"
            title={t('split.notProtected', { name })}
            text={t('split.notProtectedText')}
          />
        </div>
      )}
      <div role="alert" className="mt-3">
        {(problem ?? notMeasured) && (
          <Notice
            tone="danger"
            title={t('split.failed')}
            text={`${t(`error.${problem ?? notMeasured}`)} ${t('split.failedText')}`}
          />
        )}
      </div>
    </Dialog>
  );
}

/**
 * Asks the native side for the parts when a file may only be so large.
 *
 * @param {number} id The document.
 * @param {number} limit The largest size in megabytes.
 * @param {boolean} isOn Whether that is wanted.
 * @returns {{ lengths: number[] | null, isMeasuring: boolean, problem: string | null }} The pages of
 *   each part, or why they are not known.
 */
function useLengths(id, limit, isOn) {
  const [answer, setAnswer] = useState(
    /** @type {{ limit: number, lengths: number[] | null, problem: string | null } | null} */ (
      null
    ),
  );
  useEffect(() => {
    if (!isOn) return undefined;
    let isHere = true;
    // Waits until the number is typed.
    const timer = setTimeout(() => {
      const measure = async () => divideDocument(await sourceOf(id), Math.round(limit * MEGABYTE));
      measure().then(
        (lengths) => isHere && setAnswer({ limit, lengths, problem: null }),
        (error) => {
          void logProblem('split', error);
          if (isHere) setAnswer({ limit, lengths: null, problem: error.code ?? 'INTERNAL' });
        },
      );
    }, 300);
    return () => {
      isHere = false;
      clearTimeout(timer);
    };
  }, [id, limit, isOn]);
  if (!isOn) return { lengths: null, isMeasuring: false, problem: null };
  const isKnown = answer?.limit === limit;
  return {
    lengths: isKnown ? answer.lengths : null,
    isMeasuring: !isKnown,
    problem: isKnown ? answer.problem : null,
  };
}
