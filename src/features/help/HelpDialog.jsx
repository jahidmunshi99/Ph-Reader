/**
 * @file The help window (S22): topics at the left, what to do at the right.
 */
import { useMemo, useState } from 'react';
import { ListBox, ListBoxItem } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { usePlatform } from '../../app/platform.js';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { SearchField } from '../../components/common/Field.jsx';
import { Shortcut } from '../../components/common/Shortcut.jsx';
import { openSettings, showDialog, useWindowStore } from '../../stores/window-store.js';
import { findHelp, readTopics, topicFor } from './help-text.js';

/**
 * Draws the window. It begins with the topic of the workspace that is shown.
 *
 * @returns {import('react').JSX.Element} The window.
 */
export function HelpDialog() {
  const { t } = useTranslation();
  const { os } = usePlatform();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(() => topicFor(useWindowStore.getState()));
  const topics = useMemo(() => readTopics(t, os), [t, os]);
  const found = findHelp(topics, query);
  const topic = found.find(({ id }) => id === chosen) ?? found[0];
  const close = () => showDialog(null);

  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('help:title')}
      width="large"
      actions={
        <>
          <span className="mr-auto self-center">
            <LinkButton
              onPress={() => {
                close();
                openSettings('shortcuts');
              }}
            >
              {t('commands:name.shortcuts')}
            </LinkButton>
          </span>
          <Button onPress={close}>{t('control.close')}</Button>
        </>
      }
    >
      <div className="-mx-5.5 flex h-110 max-h-[calc(100dvh-12rem)] border-y border-line-divider">
        <div className="flex w-65 shrink-0 flex-col gap-2.5 border-r border-line-divider p-3.5">
          <SearchField
            label={t('help:search')}
            placeholder={t('help:search')}
            value={query}
            onChange={setQuery}
          />
          <ListBox
            aria-label={t('help:topics')}
            items={found}
            selectionMode="single"
            selectionBehavior="replace"
            disallowEmptySelection
            selectedKeys={topic ? [topic.id] : []}
            onSelectionChange={(keys) => {
              const [key] = keys;
              const next = topics.find(({ id }) => id === key);
              if (next) setChosen(next.id);
            }}
            renderEmptyState={() => (
              <div role="status" className="px-2.5">
                <p className="font-semibold">{t('help:nothing')}</p>
                <p className="text-secondary">{t('help:nothingText')}</p>
              </div>
            )}
            className="min-h-0 flex-1 overflow-y-auto p-0.5 outline-none"
          >
            {({ id, title }) => (
              <ListBoxItem
                id={id}
                className="cursor-default rounded-control px-2.5 py-1.75 outline-2 -outline-offset-1 outline-transparent data-focus-visible:outline-accent-base data-hovered:bg-surface-hover data-selected:bg-accent-soft data-selected:font-semibold data-selected:text-accent-base"
              >
                {title}
              </ListBoxItem>
            )}
          </ListBox>
        </div>
        {topic && (
          <section
            key={topic.id}
            tabIndex={0}
            aria-label={topic.title}
            className="min-w-0 flex-1 overflow-y-auto px-6 py-4.5 select-text focus-ring"
          >
            <h3 className="text-title-m font-bold">{topic.title}</h3>
            {topic.parts.map(({ id, title, steps, text }) => (
              <div key={id} className="mt-4">
                <h4 className="mb-1.5 font-bold">{title}</h4>
                {steps.length > 0 && (
                  <ol className="list-decimal space-y-1.5 pl-5">
                    {steps.map((step, index) => (
                      <li key={index}>
                        <Words pieces={step} />
                      </li>
                    ))}
                  </ol>
                )}
                {text.length > 0 && (
                  <p>
                    <Words pieces={text} />
                  </p>
                )}
              </div>
            ))}
            {topic.note && <p className="mt-4 text-secondary">{topic.note}</p>}
          </section>
        )}
      </div>
    </Dialog>
  );
}

/**
 * Draws a text with the names of buttons and keys in it.
 *
 * @param {object} props
 * @param {import('./help-text.js').Piece[]} props.pieces The text.
 * @returns {import('react').JSX.Element[]} The text.
 */
function Words({ pieces }) {
  return pieces.map(({ text, look }, index) => {
    if (look === 'keys') return <Shortcut key={index} keys={text} />;
    return look === 'name' ? <b key={index}>{text}</b> : <span key={index}>{text}</span>;
  });
}
