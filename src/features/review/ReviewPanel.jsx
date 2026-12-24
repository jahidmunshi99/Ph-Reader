/**
 * @file The stream of comments beside the pages (S07).
 */
import { ArrowDownUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { FilterChip } from '../../components/common/Choice.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { isObject } from '../../services/marks/geometry.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { useReviewStore } from '../../stores/review-store.js';
import { commentName, useSettingsStore } from '../../stores/settings-store.js';
import { openSettings } from '../../stores/window-store.js';
import { CommentCard } from './CommentCard.jsx';

/**
 * @typedef {import('../../services/native/marks.js').Mark} Mark
 * @typedef {import('../../stores/review-store.js').ReviewState['filter']} Filter
 */

const FILTERS = /** @type {const} */ (['all', 'open', 'mine', 'resolved']);

/**
 * Draws the comments of a document. Use its number as the key.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The panel.
 */
export function ReviewPanel({ document: { id, mayComment } }) {
  const { t } = useTranslation();
  const edits = useEditsStore((state) => state[id]);
  const { filter, order, selectedId, isWriting } = useReviewStore();
  const me = useSettingsStore(commentName);
  // Words that were typed but not sent, so that looking at another comment does not lose them.
  const [drafts, setDrafts] = useState(/** @type {Record<string, string>} */ ({}));
  const list = useRef(/** @type {HTMLUListElement | null} */ (null));

  /** @type {Record<Filter, (mark: Mark) => boolean>} */
  const fits = {
    all: () => true,
    open: ({ isResolved, kind }) => !isResolved && kind !== 'hidden',
    mine: ({ author, kind }) => author === me && kind !== 'hidden',
    resolved: ({ isResolved }) => isResolved,
  };
  const marks = edits?.now.marks.filter((mark) => !isObject(mark)) ?? [];
  // The chosen one stays, also when it was resolved just now.
  const listed = marks.filter((mark) => fits[filter](mark) || mark.id === selectedId);
  if (order === 'newest') listed.sort((a, b) => b.created.localeCompare(a.created));

  useEffect(() => {
    const card = list.current?.querySelector('[data-active]');
    card?.scrollIntoView({ block: 'nearest' });
  }, [selectedId, isWriting]);

  return (
    <aside
      data-region
      aria-label={t('review.stream')}
      className="flex w-81 shrink-0 flex-col border-l border-line-divider bg-surface-panel compact:w-100"
    >
      <div className="flex items-start gap-1.5 border-b border-line-divider px-3 py-2.5">
        <div
          role="group"
          aria-label={t('review.filter.name')}
          className="flex min-w-0 flex-1 flex-wrap gap-1.5"
        >
          {FILTERS.map((name) => (
            <FilterChip
              key={name}
              label={t(`review.filter.${name}`, { count: marks.filter(fits[name]).length })}
              isOn={filter === name}
              onChange={() => useReviewStore.setState({ filter: name })}
            />
          ))}
        </div>
        <MenuTrigger>
          <Tooltip text={t('review.order.name')} detail={t(`review.order.${order}`)}>
            <AriaButton
              aria-label={`${t('review.order.name')}: ${t(`review.order.${order}`)}`}
              className="focus-ring state-overlay ml-auto grid size-7 place-content-center rounded-control"
            >
              <ArrowDownUp size={16} aria-hidden="true" />
            </AriaButton>
          </Tooltip>
          <Popover
            offset={4}
            placement="bottom end"
            className="min-w-40 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
          >
            <Menu
              className="outline-none"
              selectionMode="single"
              selectedKeys={[order]}
              onAction={(key) =>
                useReviewStore.setState({ order: key === 'newest' ? 'newest' : 'page' })
              }
            >
              {['page', 'newest'].map((id) => (
                <MenuItem
                  key={id}
                  id={id}
                  className="flex min-h-7.5 items-center rounded-control px-3 text-primary outline-none data-focused:bg-accent-soft data-selected:font-semibold"
                >
                  {t(`review.order.${id}`)}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto p-3">
        {!mayComment && (
          <div className="mb-3">
            <Notice tone="warning" title={t('review.forbidden')} text={t('review.forbiddenText')} />
          </div>
        )}
        {(!edits || edits.state === 'reading') && (
          <p role="status" className="appear-late text-secondary">
            {t('review.reading')}
          </p>
        )}
        {edits?.state === 'failed' && (
          <div className="flex flex-col items-start gap-3">
            <Notice
              tone="danger"
              title={t('review.failed')}
              text={t(`error.${edits.problem ?? 'INTERNAL'}`)}
            />
            <Button onPress={() => void startEdits(id)}>{t('review.again')}</Button>
          </div>
        )}
        {edits?.state === 'ready' && listed.length === 0 && (
          <div>
            <p className="font-semibold">
              {t(marks.length === 0 ? 'review.empty' : 'review.nothing')}
            </p>
            {marks.length === 0 && <p className="text-secondary">{t('review.emptyText')}</p>}
          </div>
        )}
        <ul ref={list} className="flex flex-col gap-2">
          {listed.map((mark) => (
            <li key={mark.id}>
              <CommentCard
                id={id}
                mark={mark}
                isActive={mark.id === selectedId}
                isWriting={mark.id === selectedId && isWriting}
                mayChange={mayComment}
                draft={drafts[mark.id] ?? ''}
                onDraft={(text) => setDrafts((all) => ({ ...all, [mark.id]: text }))}
              />
            </li>
          ))}
        </ul>
      </div>
      <p className="flex flex-wrap items-center gap-x-2 border-t border-line-divider px-3 py-2 text-small text-secondary">
        {me ? t('review.you', { name: me }) : t('review.youNobody')}
        <LinkButton onPress={() => openSettings('editing')}>{t('review.change')}</LinkButton>
      </p>
    </aside>
  );
}
