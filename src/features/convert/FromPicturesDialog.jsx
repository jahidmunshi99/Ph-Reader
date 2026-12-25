/**
 * @file Makes a PDF from pictures, one page for each (S18). The pictures themselves never change.
 */
import { ChevronDown, ChevronUp, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../components/common/Button.jsx';
import { RadioGroup } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { stemOf } from '../../services/export/names.js';
import { placePicture } from '../../services/export/new-pages.js';
import { readPicture } from '../../services/marks/pictures.js';
import { newId } from '../../services/marks/replay.js';
import { createDocument } from '../../services/native/conversion.js';
import { logProblem } from '../../services/native/log.js';
import { addPicture } from '../../services/native/pictures.js';
import { addDocuments } from '../../stores/documents-store.js';
import { showDialog } from '../../stores/window-store.js';
import { readWhole, useMaterials } from './use-materials.js';

/**
 * @typedef {import('../../services/export/new-pages.js').Paper} Paper
 * @typedef {import('../../services/export/new-pages.js').Margin} Margin
 *
 * @typedef {import('./use-materials.js').Material & { width: number, height: number, url: string }} Row
 *   A picture in the list: its size in pixels and its address.
 */

/** Larger files are not read, as in `LARGEST_FILE` of `src-tauri/src/commands/pictures.rs`. */
const LARGEST = 100_000_000;

/**
 * Draws the dialog.
 *
 * @returns {import('react').JSX.Element} The dialog.
 */
export function FromPicturesDialog() {
  const { t } = useTranslation();
  const { pick, drop } = useMaterials();
  const [rows, setRows] = useState(/** @type {Row[]} */ ([]));
  const [paper, setPaper] = useState(/** @type {Paper} */ ('picture'));
  const [margin, setMargin] = useState(/** @type {Margin} */ ('none'));
  const [notRead, setNotRead] = useState(/** @type {string[]} */ ([]));
  const [work, setWork] = useState(/** @type {'reading' | 'making' | null} */ (null));
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  const isHere = useRef(true);
  const urls = useRef(/** @type {Set<string>} */ (new Set()));
  useEffect(() => {
    const all = urls.current;
    isHere.current = true;
    return () => {
      isHere.current = false;
      for (const url of all) URL.revokeObjectURL(url);
      all.clear();
    };
  }, []);

  const showFailure = (/** @type {unknown} */ error) => {
    setProblem(/** @type {{ code?: string }} */ (error).code ?? 'INTERNAL');
    void logProblem('pictures to PDF', error);
  };
  const add = async () => {
    setProblem(null);
    try {
      const { documents, failures } = await pick('pictures');
      const failed = failures.map(({ name }) => name);
      setWork('reading');
      for (const file of documents) {
        const read =
          file.size > LARGEST
            ? null
            : await readWhole(file)
                .then(readPicture)
                .catch((error) => void logProblem('picture', error));
        if (!isHere.current) return;
        if (!read) {
          drop(file.id);
          failed.push(file.name);
          continue;
        }
        const url = URL.createObjectURL(read.look);
        urls.current.add(url);
        const { width, height } = read.picture;
        setRows((before) => [...before, { ...file, width, height, url }]);
      }
      setNotRead(failed);
    } catch (error) {
      showFailure(error);
    }
    setWork(null);
  };
  const move = (/** @type {number} */ from, /** @type {number} */ to) => {
    const row = rows[from];
    if (row) setRows(rows.toSpliced(from, 1).toSpliced(to, 0, row));
  };
  const remove = (/** @type {Row} */ { id, url }) => {
    setRows(rows.filter((row) => row.id !== id));
    drop(id);
    urls.current.delete(url);
    URL.revokeObjectURL(url);
  };
  const close = () => {
    if (work !== 'making') showDialog(null);
  };
  const make = async () => {
    const [first] = rows;
    if (!first) return;
    setWork('making');
    setProblem(null);
    try {
      const pages = [];
      const objects = [];
      for (const [index, row] of rows.entries()) {
        const read = await readPicture(await readWhole(row));
        if (!read) throw new Error('The picture cannot be read any more');
        const image = newId();
        await addPicture(first.id, image, read.picture);
        const { page, rect } = placePicture(row, paper, margin);
        pages.push(page);
        objects.push({ page: index + 1, kind: /** @type {const} */ ('image'), rect, image });
      }
      const opened = await createDocument(first.id, pages, objects, `${stemOf(first.name)}.pdf`);
      if (opened.documents.length > 0) {
        showDialog(null);
        addDocuments(opened);
        return;
      }
    } catch (error) {
      showFailure(error);
    }
    setWork(null);
  };

  const count = rows.length;
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.fromPictures.title')}
      icon={ImagePlus}
      width="medium"
      actions={
        <>
          <p role="status" className="mr-auto self-center text-secondary">
            {work ? t(`convert.${work}`) : count > 0 && t('convert.pageCount', { count })}
          </p>
          {work !== 'making' && (
            <>
              <Button onPress={close}>{t('control.cancel')}</Button>
              <Button
                look="primary"
                onPress={() => void make()}
                unavailableReason={
                  work
                    ? t('convert.reading')
                    : count === 0
                      ? t('convert.fromPictures.needsOne')
                      : undefined
                }
              >
                {t('convert.make')}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <Button
            look="soft"
            icon={Plus}
            autoFocus
            onPress={() => void add()}
            unavailableReason={work ? t(`convert.${work}`) : undefined}
          >
            {t('convert.fromPictures.add')}
          </Button>
        </div>
        {count === 0 ? (
          <div className="rounded-control border border-dashed border-line-control px-4 py-8 text-center">
            <p className="font-semibold">{t('convert.fromPictures.empty')}</p>
            <p className="text-secondary">{t('convert.fromPictures.emptyText')}</p>
          </div>
        ) : (
          <ol
            aria-label={t('convert.fromPictures.list')}
            className="max-h-64 overflow-y-auto rounded-control border border-line-divider"
          >
            {rows.map((row, index) => (
              <li
                key={row.id}
                className="flex items-center gap-3 border-b border-line-divider px-2.5 py-1.5 last:border-b-0"
              >
                <span className="w-6 text-right text-secondary">{index + 1}</span>
                <img src={row.url} alt="" className="size-10 shrink-0 object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    <bdi>{row.name}</bdi>
                  </span>
                  <span className="block text-small text-secondary">
                    {t('convert.fromPictures.size', { width: row.width, height: row.height })}
                  </span>
                </span>
                <IconButton
                  name={t('combine.up', { name: row.name })}
                  icon={ChevronUp}
                  onPress={() => move(index, index - 1)}
                  unavailableReason={
                    work ? t(`convert.${work}`) : index === 0 ? t('combine.isFirst') : undefined
                  }
                />
                <IconButton
                  name={t('combine.down', { name: row.name })}
                  icon={ChevronDown}
                  onPress={() => move(index, index + 1)}
                  unavailableReason={
                    work
                      ? t(`convert.${work}`)
                      : index === count - 1
                        ? t('combine.isLast')
                        : undefined
                  }
                />
                <IconButton
                  name={t('combine.remove', { name: row.name })}
                  icon={Trash2}
                  onPress={() => remove(row)}
                  unavailableReason={work ? t(`convert.${work}`) : undefined}
                />
              </li>
            ))}
          </ol>
        )}
        {notRead.length > 0 && (
          <p role="alert" className="font-semibold text-danger-base">
            {t('convert.fromPictures.notRead', { names: notRead.join(', ') })}
          </p>
        )}
        <div className="grid gap-4 compact:grid-cols-2">
          <RadioGroup
            name={t('convert.paper')}
            value={paper}
            onChange={setPaper}
            options={[
              { value: 'picture', label: t('convert.paperOf.picture') },
              { value: 'a4', label: t('convert.paperOf.a4') },
              { value: 'letter', label: t('convert.paperOf.letter') },
            ]}
          />
          <RadioGroup
            name={t('convert.margin')}
            value={margin}
            onChange={setMargin}
            options={[
              { value: 'none', label: t('convert.marginOf.none') },
              { value: 'narrow', label: t('convert.marginOf.narrow') },
            ]}
          />
        </div>
        <div role="alert" className="empty:hidden">
          {problem && (
            <Notice tone="danger" title={t('convert.notMade')} text={t(`error.${problem}`)} />
          )}
        </div>
      </div>
    </Dialog>
  );
}
