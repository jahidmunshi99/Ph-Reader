/**
 * @file Makes one file from several (S10). The files themselves never change.
 */
import {
  ChevronDown,
  ChevronUp,
  Combine,
  FileText,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { PasswordField, TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { collectPages } from '../../services/native/new-files.js';
import { pagesBetween, readPageRanges } from '../../services/pdf/page-ranges.js';
import { addDocuments, useDocumentsStore } from '../../stores/documents-store.js';
import { hasChanges, sourceOf } from '../../stores/edits-store.js';
import {
  closeSources,
  openSources,
  unlockSource,
  useSourcesStore,
} from '../../stores/sources-store.js';
import { showDialog } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { formatSize } from '../../utils/format-size.js';
import { Thumbnail } from '../reader/Thumbnail.jsx';

/**
 * @typedef {{ key: number, id: number, range: string }} Row A file in the list, and which pages of it.
 * @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument
 * @typedef {import('../../stores/sources-store.js').SourceFile} SourceFile
 *
 * @typedef {Row & { file: OpenDocument | SourceFile, isDocument: boolean, pages: number[] | null }} Entry
 *   A row with its file; `pages` is null when they cannot be used.
 */

/** Makes a key for a row, because a file can be in the list twice. */
let nextKey = 1;

/**
 * Makes a row.
 *
 * @param {number} id The file.
 * @returns {Row} The row, for all pages.
 */
const newRow = (id) => ({ key: nextKey++, id, range: '' });

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {OpenDocument | null} props.document The document on the screen, which is the first file.
 * @returns {import('react').JSX.Element} The dialog.
 */
export default function CombineDialog({ document }) {
  const { t, i18n } = useTranslation();
  const documents = useDocumentsStore((state) => state.documents);
  const sources = useSourcesStore();
  const [rows, setRows] = useState(() => (document ? [newRow(document.id)] : []));
  const [chosenKey, setChosenKey] = useState(rows[0]?.key ?? 0);
  const [name, setName] = useState(() =>
    t('combine.defaultName', { date: new Date().toLocaleDateString('sv') }),
  );
  const [keepsBookmarks, setKeepsBookmarks] = useState(true);
  const [addsBookmarks, setAddsBookmarks] = useState(true);
  const [notOpened, setNotOpened] = useState(/** @type {string[]} */ ([]));
  const [isMaking, setIsMaking] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));

  const entries = rows.flatMap((row) => {
    const own = documents.find((item) => item.id === row.id);
    const file = own ?? sources[row.id];
    if (!file) return [];
    const isAll = row.range.trim() === '' || row.range.trim() === t('combine.all');
    const isUsable = file.state === 'ready' && file.mayExtract;
    const pages = !isUsable
      ? null
      : isAll
        ? pagesBetween(1, file.pageCount)
        : readPageRanges(row.range, file.pageCount);
    return [{ ...row, file, isDocument: own !== undefined, pages }];
  });
  const at = entries.findIndex(({ key }) => key === chosenKey);
  const chosen = entries[at];
  const locked = entries.find(({ file }) => file.state === 'locked');
  const count = entries.reduce((sum, { pages }) => sum + (pages?.length ?? 0), 0);
  const bytes = entries.reduce(
    (sum, { file, pages }) =>
      sum + (file.size * (pages?.length ?? 0)) / Math.max(1, file.pageCount),
    0,
  );
  const size = formatSize(bytes, i18n.language);
  const protectedNames = [
    ...new Set(
      entries
        .filter(({ file }) => file.isProtected && file.state === 'ready')
        .map(({ file }) => file.name),
    ),
  ];
  const others = documents.filter(({ state }) => state === 'ready');

  const close = () => {
    if (isMaking) return;
    showDialog(null);
    closeSources(entries.flatMap(({ id, isDocument }) => (isDocument ? [] : [id])));
  };
  const append = (/** @type {number[]} */ ids) => {
    const added = ids.map(newRow);
    setRows((before) => [...before, ...added]);
    if (added[0]) setChosenKey(added[0].key);
  };
  const addFiles = async () => {
    try {
      const { ids, failures } = await openSources(true);
      setNotOpened(failures.map((failure) => failure.name));
      append(ids);
    } catch (error) {
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      await logProblem('combine', error);
    }
  };
  const move = (/** @type {number} */ from, /** @type {number} */ to) => {
    const row = rows[from];
    if (!row || to < 0 || to >= rows.length || from === to) return;
    setRows(rows.toSpliced(from, 1).toSpliced(to, 0, row));
  };
  const remove = () => {
    if (!chosen) return;
    const left = rows.filter(({ key }) => key !== chosen.key);
    setRows(left);
    setChosenKey(left[Math.min(at, left.length - 1)]?.key ?? 0);
    if (!chosen.isDocument) closeSources([chosen.id]);
  };
  const combine = async () => {
    setIsMaking(true);
    setProblem(null);
    try {
      const opened = await collectPages(
        await Promise.all(
          entries.map(async ({ id, file, pages }) => ({
            source: await sourceOf(id),
            pages: pages ?? [],
            title: addsBookmarks ? file.name.replace(/\.pdf$/i, '') : null,
          })),
        ),
        keepsBookmarks,
        name.trim() || t('combine.defaultName', { date: '' }),
      );
      setIsMaking(false);
      if (opened.documents.length === 0) return;
      addDocuments(opened);
      showDialog(null);
      closeSources(entries.flatMap(({ id, isDocument }) => (isDocument ? [] : [id])));
    } catch (error) {
      setIsMaking(false);
      setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
      await logProblem('combine', error);
    }
  };

  const chosenName = chosen?.file.name;
  const none = chosen ? undefined : t('combine.noneChosen');
  const reason =
    entries.length === 0
      ? t('combine.needsFiles')
      : entries.some(({ pages }) => !pages)
        ? t('combine.needsAll')
        : undefined;
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('combine.title')}
      icon={Combine}
      width="large"
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {isMaking ? t('organize.making') : count > 0 && t('combine.total', { count, size })}
          </p>
          {!isMaking && (
            <>
              <Button onPress={close}>{t('control.cancel')}</Button>
              <Button look="primary" onPress={combine} unavailableReason={reason}>
                {t('combine.button', { count })}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap gap-2">
          <Button look="soft" icon={Plus} onPress={() => void addFiles()} autoFocus>
            {t('combine.add')}
          </Button>
          <MenuTrigger>
            <Button
              icon={FileText}
              unavailableReason={others.length > 0 ? undefined : t('combine.noOpen')}
            >
              {t('combine.addOpen')}
            </Button>
            <Popover
              offset={4}
              className="max-w-100 min-w-52 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
            >
              <Menu className="outline-none" onAction={(key) => append([Number(key)])}>
                {others.map((item) => (
                  <MenuItem
                    key={item.id}
                    id={item.id}
                    className="flex min-h-7.5 items-center truncate rounded-control px-3 text-primary outline-none data-focused:bg-accent-soft"
                  >
                    {item.name}
                  </MenuItem>
                ))}
              </Menu>
            </Popover>
          </MenuTrigger>
          <div className="ml-auto flex gap-1.5">
            <IconButton
              name={t('combine.up', { name: chosenName ?? '' })}
              icon={ChevronUp}
              size="large"
              onPress={() => move(at, at - 1)}
              unavailableReason={none ?? (at === 0 ? t('combine.isFirst') : undefined)}
            />
            <IconButton
              name={t('combine.down', { name: chosenName ?? '' })}
              icon={ChevronDown}
              size="large"
              onPress={() => move(at, at + 1)}
              unavailableReason={
                none ?? (at === entries.length - 1 ? t('combine.isLast') : undefined)
              }
            />
            <IconButton
              name={t('combine.remove', { name: chosenName ?? '' })}
              icon={Trash2}
              size="large"
              onPress={remove}
              unavailableReason={none}
            />
          </div>
        </div>
        {entries.length === 0 ? (
          <div className="rounded-control border border-dashed border-line-control px-4 py-8 text-center">
            <p className="font-semibold">{t('combine.empty')}</p>
            <p className="text-secondary">{t('combine.emptyText')}</p>
          </div>
        ) : (
          <FileList
            entries={entries}
            chosenKey={chosenKey}
            onChoose={setChosenKey}
            onMove={move}
            onRange={(key, range) =>
              setRows(rows.map((row) => (row.key === key ? { ...row, range } : row)))
            }
          />
        )}
        {notOpened.length > 0 && (
          <p role="alert" className="font-semibold text-danger-base">
            {t('combine.notOpened', { names: notOpened.join(', ') })}
          </p>
        )}
        {locked && <Unlock key={locked.id} file={locked.file} />}
        <div className="grid gap-4 border-t border-line-divider pt-3.5 compact:grid-cols-2">
          <TextField label={t('combine.saveAs')} value={name} onChange={setName} />
          <div className="flex flex-col items-start justify-end gap-1">
            <Checkbox isChecked={keepsBookmarks} onChange={setKeepsBookmarks}>
              {t('combine.keep')}
            </Checkbox>
            <Checkbox isChecked={addsBookmarks} onChange={setAddsBookmarks}>
              {t('combine.addBookmarks')}
            </Checkbox>
          </div>
        </div>
        {protectedNames.length > 0 && (
          <Notice
            tone="warning"
            title={t('combine.notProtected', {
              count: protectedNames.length,
              names: new Intl.ListFormat(i18n.language).format(protectedNames),
            })}
            text={t('combine.notProtectedText')}
          />
        )}
        <div role="alert">
          {problem && (
            <Notice tone="danger" title={t('combine.failed')} text={t(`error.${problem}`)} />
          )}
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Asks for the password of a file in the list.
 *
 * @param {object} props
 * @param {OpenDocument | SourceFile} props.file The file.
 * @returns {import('react').JSX.Element} The field.
 */
function Unlock({ file: { id, name, isPasswordWrong } }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const unlock = () => {
    if (password) unlockSource(id, password);
    setPassword('');
  };
  return (
    <div className="flex items-start gap-2 rounded-control border border-line-divider bg-surface-panel p-3">
      <div className="min-w-0 flex-1">
        <PasswordField
          label={t('combine.passwordFor', { name })}
          value={password}
          onChange={setPassword}
          onEnter={unlock}
          error={isPasswordWrong && !password ? t('reader.password.wrong') : undefined}
        />
      </div>
      <Button className="mt-5.5" onPress={unlock}>
        {t('combine.unlock')}
      </Button>
    </div>
  );
}

const COLUMNS = 'grid grid-cols-[3.25rem_minmax(0,1fr)_3.5rem_9rem_4.5rem] items-center gap-2 px-2';

/**
 * The files in their order.
 *
 * @param {object} props
 * @param {Entry[]} props.entries The files.
 * @param {number} props.chosenKey The chosen row.
 * @param {(key: number) => void} props.onChoose Chooses a row.
 * @param {(from: number, to: number) => void} props.onMove Moves a row.
 * @param {(key: number, range: string) => void} props.onRange Changes which pages are used.
 * @returns {import('react').JSX.Element} The list.
 */
function FileList({ entries, chosenKey, onChoose, onMove, onRange }) {
  const { t, i18n } = useTranslation();
  const list = useRef(/** @type {HTMLOListElement | null} */ (null));
  const drag = (/** @type {number} */ index) => ({
    onPointerDown: (/** @type {import('react').PointerEvent} */ event) => {
      if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (/** @type {import('react').PointerEvent} */ event) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const places = [...(list.current?.children ?? [])].map((row) => row.getBoundingClientRect());
      const to = places.findIndex(
        ({ top, bottom }) => event.clientY >= top && event.clientY < bottom,
      );
      if (to !== -1) onMove(index, to);
    },
  });
  return (
    <div>
      <div
        aria-hidden="true"
        className={classNames(
          COLUMNS,
          'rounded-control bg-surface-panel py-1.5 text-small font-semibold',
        )}
      >
        <span>{t('combine.number')}</span>
        <span>{t('combine.file')}</span>
        <span>{t('combine.pages')}</span>
        <span>{t('combine.range')}</span>
        <span>{t('combine.size')}</span>
      </div>
      <ol ref={list} aria-label={t('combine.list')} className="mt-1 flex flex-col">
        {entries.map((entry, index) => {
          const { key, id, file, range, pages } = entry;
          const isChosen = key === chosenKey;
          return (
            <li
              key={key}
              aria-current={isChosen}
              onPointerDownCapture={() => onChoose(key)}
              onFocusCapture={() => onChoose(key)}
              onKeyDown={(event) => {
                const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                if (!event.altKey || !step) return;
                event.preventDefault();
                onMove(index, index + step);
              }}
              className={classNames(
                COLUMNS,
                'min-h-13 rounded-control border py-1',
                isChosen ? 'border-accent-base bg-accent-soft' : 'border-transparent',
              )}
            >
              <span className="flex items-center gap-1">
                <span
                  {...drag(index)}
                  title={t('combine.drag')}
                  className="cursor-grab touch-none py-2 text-secondary"
                >
                  <GripVertical size={14} aria-hidden="true" />
                </span>
                {index + 1}
              </span>
              <span className="flex min-w-0 items-center gap-2.5">
                {file.state === 'ready' ? (
                  <Thumbnail
                    id={id}
                    page={pages?.[0] ?? 1}
                    isCurrent={false}
                    className="h-10 w-7.5 shrink-0"
                  />
                ) : (
                  <FileText size={20} aria-hidden="true" className="mx-1 shrink-0 text-secondary" />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    <bdi>{file.name}</bdi>
                  </span>
                  <About entry={entry} />
                </span>
              </span>
              <span>{file.pageCount || ''}</span>
              <TextField
                label={t('combine.rangeOf', { name: file.name })}
                isLabelHidden
                value={range}
                placeholder={t('combine.all')}
                onChange={(next) => onRange(key, next)}
                error={
                  file.state === 'ready' && file.mayExtract && !pages
                    ? t('combine.rangeWrong', { count: file.pageCount })
                    : undefined
                }
              />
              <span className="text-small text-secondary">
                {formatSize(file.size, i18n.language)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Says what is special about a file.
 *
 * @param {object} props
 * @param {Entry} props.entry The file.
 * @returns {import('react').JSX.Element | null} The line below its name.
 */
function About({ entry: { id, file, isDocument } }) {
  const { t } = useTranslation();
  const { state, problem, isProtected, mayExtract } = file;
  const [tone, words] =
    state === 'failed'
      ? ['text-danger-base', t(`error.${problem ?? 'INTERNAL'}`)]
      : state === 'opening'
        ? ['text-secondary', t('combine.opening')]
        : state === 'locked'
          ? ['text-warning-base', t('combine.locked')]
          : !mayExtract
            ? ['text-danger-base', t('combine.forbidden')]
            : isProtected
              ? ['text-warning-base', t('combine.unlocked')]
              : isDocument
                ? ['text-secondary', t(hasChanges(id) ? 'combine.openChanged' : 'combine.open')]
                : ['', ''];
  return words ? <span className={classNames('block text-small', tone)}>{words}</span> : null;
}
