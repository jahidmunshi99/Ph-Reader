/**
 * @file Asks which pages of another file to insert, or to take in place of the chosen ones.
 */
import { FileInput } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { RadioGroup } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { PasswordField, TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { pagesBetween, readPageRanges, writePageRanges } from '../../services/pdf/page-ranges.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { unlockSource, useSourcesStore } from '../../stores/sources-store.js';
import { Thumbnail } from '../reader/Thumbnail.jsx';
import { leaveSource, takeSourcePages } from './organize-actions.js';
import { usePagesInUse } from './use-pages-in-use.js';

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document that
 *   gets the pages.
 * @returns {import('react').JSX.Element | null} The dialog.
 */
export default function SourceDialog({ document }) {
  const { t } = useTranslation();
  const source = useOrganizeStore((state) => state.source);
  const file = useSourcesStore((state) => state[source?.id ?? 0]);
  const { positions } = usePagesInUse(document);
  const [choice, setChoice] = useState(/** @type {'all' | 'range'} */ ('all'));
  const [range, setRange] = useState('');
  const [password, setPassword] = useState('');
  if (!source || !file) return null;

  const { id, name, state, pageCount, problem, mayExtract, isPasswordWrong } = file;
  const { use } = source;
  const pages =
    choice === 'all' ? pagesBetween(1, pageCount) : (readPageRanges(range, pageCount) ?? []);
  const isReady = state === 'ready' && mayExtract;
  const unlock = () => {
    if (password) unlockSource(id, password);
    setPassword('');
  };
  return (
    <Dialog
      isOpen
      onClose={leaveSource}
      title={t(`organize.source.${use}`, { name })}
      icon={FileInput}
      actions={
        <>
          <Button onPress={leaveSource}>{t('control.cancel')}</Button>
          {state === 'locked' && (
            <Button look="primary" onPress={unlock}>
              {t('organize.source.unlock')}
            </Button>
          )}
          {isReady && (
            <Button
              look="primary"
              autoFocus
              onPress={() => void takeSourcePages(pages)}
              unavailableReason={pages.length > 0 ? undefined : t('organize.pagesOf.noPages')}
            >
              {t(`organize.source.${use}Button`, { count: pages.length })}
            </Button>
          )}
        </>
      }
    >
      {state === 'opening' && (
        <p role="status" className="text-secondary">
          {t('organize.source.opening')}
        </p>
      )}
      {state === 'failed' && (
        <Notice
          tone="danger"
          title={t('organize.source.failed')}
          text={t(`error.${problem ?? 'INTERNAL'}`)}
        />
      )}
      {state === 'locked' && (
        <PasswordField
          label={t('reader.password.label')}
          value={password}
          onChange={setPassword}
          onEnter={unlock}
          error={isPasswordWrong && !password ? t('reader.password.wrong') : undefined}
        />
      )}
      {state === 'ready' && !mayExtract && (
        <Notice
          tone="warning"
          title={t('organize.source.forbidden')}
          text={t('organize.source.forbiddenText')}
        />
      )}
      {isReady && file.isProtected && !document.isProtected && (
        <div className="mb-4">
          <Notice
            tone="warning"
            title={t('organize.source.protected', { name })}
            text={t('organize.source.protectedText')}
          />
        </div>
      )}
      {isReady && (
        <div className="flex gap-5">
          <Thumbnail
            id={id}
            page={pages[0] ?? 1}
            isCurrent={false}
            width={192}
            isSnug
            className="h-34 w-24 shrink-0"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="text-secondary">
              {use === 'insert'
                ? t('organize.source.insertText', { page: positions.at(-1) })
                : t('organize.source.replaceText', {
                    count: positions.length,
                    pages: writePageRanges(positions),
                  })}
            </p>
            <RadioGroup
              name={t('organize.pagesOf.pages')}
              value={choice}
              onChange={setChoice}
              options={[
                { value: 'all', label: t('organize.pagesOf.all', { count: pageCount }) },
                { value: 'range', label: t('organize.pagesOf.range') },
              ]}
            />
            {choice === 'range' && (
              <TextField
                label={t('organize.pagesOf.rangeLabel')}
                value={range}
                onChange={setRange}
                help={t('organize.pagesOf.rangeHelp')}
                error={
                  range && pages.length === 0
                    ? t('organize.pagesOf.rangeWrong', { count: pageCount })
                    : undefined
                }
              />
            )}
            <p className="text-small text-secondary">{t('organize.source.forms')}</p>
          </div>
        </div>
      )}
    </Dialog>
  );
}
