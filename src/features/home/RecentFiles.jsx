/**
 * @file The files on Home (S03), those with a star first, as cards with previews or as a list.
 */
import { FileText, LayoutGrid, List, Lock, TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { LinkButton } from '../../components/common/Button.jsx';
import { SegmentedChoice, Switch } from '../../components/common/Choice.jsx';
import { StarToggle } from '../../components/common/StarToggle.jsx';
import {
  loadRecent,
  locateRecent,
  openRecent,
  toggleFileStar,
  useRecentStore,
} from '../../stores/recent-store.js';
import { changeSettings, useSettingsStore } from '../../stores/settings-store.js';
import { classNames } from '../../utils/class-names.js';
import { formatOpened } from '../../utils/format-opened.js';

/** @typedef {import('../../stores/recent-store.js').RecentFile} RecentFile */

/**
 * Draws the files with a star, when there are any, and the others.
 *
 * @returns {import('react').JSX.Element} The files, or what will be here.
 */
export function RecentFiles() {
  const { t } = useTranslation();
  const files = useRecentStore((state) => state.files);
  const { recentAsList, showPreviews, rememberFiles } = useSettingsStore((state) => state.settings);
  // Files can move while the app runs, so every visit looks again.
  useEffect(() => void loadRecent(), []);
  const hasFiles = files !== null && files.length > 0;
  const starred = files?.filter(({ isStarred }) => isStarred) ?? [];
  const others = files?.filter(({ isStarred }) => !isStarred) ?? [];
  return (
    <>
      {starred.length > 0 && (
        <section aria-labelledby="home-starred">
          <h2 id="home-starred" className="mb-2 text-title-s font-semibold">
            {t('home.starred')}
          </h2>
          <Files files={starred} isList={recentAsList} />
        </section>
      )}
      <section aria-labelledby="home-recent" className="flex flex-1 flex-col">
        <div className="mb-2 flex min-h-7.5 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="home-recent" className="text-title-s font-semibold">
            {t('home.recent')}
          </h2>
          {hasFiles && (
            <div className="flex items-center gap-4">
              <SegmentedChoice
                name={t('home.look')}
                value={recentAsList ? 'list' : 'cards'}
                options={[
                  { value: 'cards', label: t('home.cards'), icon: LayoutGrid },
                  { value: 'list', label: t('home.list'), icon: List },
                ]}
                onChange={(look) => void changeSettings({ recentAsList: look === 'list' })}
              />
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="text-secondary">
                  {t('home.previews')}
                </span>
                <Switch
                  name={t('home.previews')}
                  isOn={showPreviews}
                  onChange={async (showPreviews) => {
                    // The native side removes the pictures when they are switched off.
                    await changeSettings({ showPreviews });
                    await loadRecent();
                  }}
                />
              </div>
            </div>
          )}
        </div>
        {files?.length === 0 && (
          <div className="grid min-h-40 flex-1 place-content-center rounded-card border border-dashed border-line-control p-6 text-center">
            <p className="text-title-m font-semibold">
              {t(rememberFiles ? 'home.emptyTitle' : 'home.offTitle')}
            </p>
            <p className="mt-1 text-secondary">
              {t(rememberFiles ? 'home.emptyText' : 'home.offText')}
            </p>
          </div>
        )}
        {others.length > 0 && <Files files={others} isList={recentAsList} />}
        {hasFiles && others.length === 0 && (
          <p className="text-secondary">{t('home.allStarred')}</p>
        )}
      </section>
    </>
  );
}

/**
 * Some of the files.
 *
 * @param {object} props
 * @param {RecentFile[]} props.files The files.
 * @param {boolean} props.isList As lines instead of cards.
 * @returns {import('react').JSX.Element} The list.
 */
function Files({ files, isList }) {
  return (
    <ul
      className={
        isList
          ? 'overflow-hidden rounded-card border border-line-divider bg-surface-raised'
          : 'grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3 compact:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] compact:gap-4.5'
      }
    >
      {files.map((file) =>
        isList ? <Row key={file.id} file={file} /> : <Card key={file.id} file={file} />,
      )}
    </ul>
  );
}

/**
 * The star of a file. It is beside the button that opens the file, because a button cannot hold
 * another one.
 *
 * @param {object} props
 * @param {RecentFile} props.file The file.
 * @param {string} [props.className] Extra classes for the layout only.
 * @returns {import('react').JSX.Element} The star.
 */
function FileStar({ file, className }) {
  const { t } = useTranslation();
  return (
    <StarToggle
      name={t('home.star', { name: file.name })}
      isOn={file.isStarred}
      onChange={() => void toggleFileStar(file)}
      className={className}
    />
  );
}

/**
 * Writes when a file was opened and how long it is.
 *
 * @param {object} props
 * @param {RecentFile} props.file The file.
 * @returns {import('react').JSX.Element} The line.
 */
function About({ file }) {
  const { t } = useTranslation();
  return (
    <span className="text-small text-secondary">
      {t('home.about', {
        opened: formatOpened(new Date(file.openedAt), new Date(), t('app.dateLocale')),
        pages: t('home.pages', { count: file.pageCount }),
      })}
    </span>
  );
}

/**
 * A file as a card. A file that is gone is no button; it offers to look for it.
 *
 * @param {object} props
 * @param {RecentFile} props.file The file.
 * @returns {import('react').JSX.Element} The card.
 */
function Card({ file }) {
  const { id, name, isMissing, isProtected } = file;
  const Sign = isMissing ? TriangleAlert : Lock;
  const content = (
    <>
      <span className="flex h-31 w-full items-start justify-center overflow-hidden rounded-t-card bg-surface-canvas compact:h-37.5">
        <Preview file={file} />
      </span>
      <span className="flex w-full flex-col gap-0.5 px-3.5 py-2.5">
        <span className="flex items-center gap-2">
          <span title={name} className="flex-1 truncate font-semibold">
            <bdi>{name}</bdi>
          </span>
          {(isMissing || isProtected) && (
            <Sign
              size={14}
              aria-hidden="true"
              className={isMissing ? 'text-danger-base' : 'text-secondary'}
            />
          )}
        </span>
        <span className="flex min-h-6 items-center justify-between gap-2">
          <About file={file} />
          {isMissing && <Locate file={file} />}
        </span>
      </span>
    </>
  );
  const look = 'flex w-full flex-col rounded-card border border-line-divider text-left';
  return (
    <li className="relative">
      {isMissing ? (
        <div className={classNames(look, 'bg-surface-raised')}>{content}</div>
      ) : (
        <AriaButton
          onPress={() => void openRecent(id)}
          className={classNames(look, 'focus-ring state-surface-raised')}
        >
          {content}
        </AriaButton>
      )}
      <FileStar
        file={file}
        className="absolute top-2 right-2 border border-line-divider bg-surface-raised"
      />
    </li>
  );
}

/**
 * The first pages of a file, or why they are not shown.
 *
 * @param {object} props
 * @param {RecentFile} props.file The file.
 * @returns {import('react').JSX.Element} The picture.
 */
function Preview({ file: { previews, isMissing, isProtected } }) {
  const { t } = useTranslation();
  if (previews.length > 0 && !isMissing) {
    return (
      <span className="flex gap-2.5 pt-3.5">
        {previews.map((picture, index) => (
          <img
            key={index}
            src={picture}
            alt=""
            draggable={false}
            className={classNames(
              'w-18.5 self-start border border-line-divider bg-page-paper',
              index === 1 && 'mt-2.5',
            )}
          />
        ))}
      </span>
    );
  }
  const Sign = isMissing ? TriangleAlert : isProtected ? Lock : FileText;
  return (
    <span
      className={classNames(
        'flex flex-col items-center gap-2 self-center text-small',
        isMissing ? 'font-semibold text-danger-base' : 'text-secondary',
      )}
    >
      <Sign size={24} aria-hidden="true" />
      {isMissing ? t('home.missing') : isProtected ? t('home.protected') : t('home.noPreview')}
    </span>
  );
}

/**
 * A file as a line of the list.
 *
 * @param {object} props
 * @param {RecentFile} props.file The file.
 * @returns {import('react').JSX.Element} The line.
 */
function Row({ file }) {
  const { t } = useTranslation();
  const { id, name, isMissing, isProtected } = file;
  const Sign = isMissing ? TriangleAlert : isProtected ? Lock : FileText;
  const content = (
    <>
      <Sign
        size={16}
        aria-hidden="true"
        className={classNames('shrink-0', isMissing ? 'text-danger-base' : 'text-secondary')}
      />
      <span className="min-w-0 flex-1 truncate font-semibold">
        <bdi>{name}</bdi>
      </span>
      {isMissing && <span className="text-small text-danger-base">{t('home.missing')}</span>}
      {isProtected && !isMissing && <span className="sr-only">{t('home.protected')}</span>}
      <About file={file} />
    </>
  );
  const look = 'flex min-h-9.5 min-w-0 flex-1 items-center gap-3 px-3.5 text-left';
  return (
    <li className="flex items-center border-b border-line-divider pr-2 last:border-b-0">
      {isMissing ? (
        <div className={look}>
          {content}
          <Locate file={file} />
        </div>
      ) : (
        <AriaButton
          onPress={() => void openRecent(id)}
          className={classNames(look, 'focus-ring state-surface-raised -outline-offset-2')}
        >
          {content}
        </AriaButton>
      )}
      <FileStar file={file} />
    </li>
  );
}

/**
 * The link that looks for a file that was moved.
 *
 * @param {object} props
 * @param {RecentFile} props.file The file.
 * @returns {import('react').JSX.Element} The link.
 */
function Locate({ file: { id, name } }) {
  const { t } = useTranslation();
  return (
    <LinkButton onPress={() => void locateRecent(id)}>
      {t('home.locate')}
      <span className="sr-only"> {name}</span>
    </LinkButton>
  );
}
