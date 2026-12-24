/**
 * @file The pages whose text is recognized, how far each one is and how sure the result is (S12).
 */
import { useTranslation } from 'react-i18next';
import { SidePanel } from '../../components/layout/SidePanel.jsx';
import { usePosition } from '../../stores/edits-store.js';
import { isOpenJob, jobOf, useRecogniseStore } from '../../stores/recognise-store.js';
import { useWindowStore } from '../../stores/window-store.js';
import { Thumbnail } from '../reader/Thumbnail.jsx';

/** @typedef {import('../../stores/recognise-store.js').JobPage} JobPage */

/** How each state looks. The words say the same. */
const LOOKS = {
  waiting: 'text-secondary',
  running: 'text-accent-base',
  done: 'text-success-base',
  empty: 'text-secondary',
  failed: 'text-danger-base',
};

/**
 * Tells if the list is shown beside the pages. There is only one right panel at a time.
 *
 * @param {number | undefined} id The document on the screen.
 * @returns {boolean} True in Process after text was recognized, unless the person has closed it.
 */
export function useIsRecognisedShown(id) {
  const isProcess = useWindowStore((state) => state.workspace === 'process');
  const panel = useWindowStore((state) => state.panel);
  const isThere = useRecogniseStore((state) => state.isListOpen && jobOf(state, id) !== null);
  return isProcess && isThere && panel === null;
}

/**
 * Draws the list.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @returns {import('react').JSX.Element | null} The panel.
 */
export function RecognisedPanel({ id }) {
  const { t } = useTranslation();
  const job = useRecogniseStore((state) => jobOf(state, id));
  if (!job) return null;
  return (
    <SidePanel
      title={t('recognise.list')}
      isOverPage
      onClose={() => useRecogniseStore.setState({ isListOpen: false })}
    >
      <ul className="flex flex-col gap-3">
        {job.pages.map((page) => (
          <Row key={page.position} id={id} page={page} isOver={!isOpenJob(job)} />
        ))}
      </ul>
    </SidePanel>
  );
}

/**
 * One page.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {JobPage} props.page The page.
 * @param {boolean} props.isOver Whether the job is over, so that nothing waits any more.
 * @returns {import('react').JSX.Element} The row.
 */
function Row({ id, page: { position, page, state, confidence }, isOver }) {
  const { t } = useTranslation();
  // Where the page is now, when the person moves pages meanwhile.
  const now = usePosition(id, page);
  const isStopped = isOver && (state === 'waiting' || state === 'running');
  return (
    <li className="flex gap-3">
      {now ? (
        <Thumbnail id={id} page={now} isCurrent={false} width={60} className="h-11 w-8 shrink-0" />
      ) : (
        <span className="h-11 w-8 shrink-0 border border-line-divider bg-surface-hover" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t('recognise.page', { page: position })}</p>
        <p className={isStopped ? 'text-secondary' : LOOKS[state]}>
          {isStopped ? t('recognise.stopped') : t(`recognise.state.${state}`, { confidence })}
        </p>
        {state === 'running' && !isStopped && (
          <span
            aria-hidden="true"
            className="mt-1 block h-1 rounded-full bg-accent-base motion-safe:animate-pulse motion-reduce:hidden"
          />
        )}
      </div>
    </li>
  );
}
