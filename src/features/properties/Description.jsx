/**
 * @file What a document says about itself in the Properties panel (S17), and the fields that change it.
 * The change is saved as a new file; the open document stays as it is.
 */
import { Info, Plus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, LinkButton } from '../../components/common/Button.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { useEditsStore } from '../../stores/edits-store.js';
import {
  changedWords,
  saveDescription,
  startDescribing,
  stopDescribing,
  typeWord,
  usePropertiesStore,
  WORDS,
} from '../../stores/properties-store.js';
import { descriptionRows } from './property-rows.js';
import { Rows, Section } from './Section.jsx';

/** @typedef {import('../../services/pdf/facts.js').Facts} Facts */

/**
 * Draws the section.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {Facts} props.facts What it says about itself.
 * @returns {import('react').JSX.Element} The section.
 */
export function Description({ document, facts }) {
  const { t } = useTranslation();
  const { id, mayEdit } = document;
  const draft = usePropertiesStore((state) => state[id]);
  const [isOpen, setIsOpen] = useState(true);
  // The fields are gone after Cancel, and the focus must not be lost with them.
  const [wasEditing, setWasEditing] = useState(false);
  const reason = mayEdit ? undefined : t('properties.forbidden');
  const start = () => {
    setIsOpen(true);
    setWasEditing(false);
    startDescribing(id, facts);
  };
  const hasNothing = !facts.title && !facts.author;
  const rows = descriptionRows(t, facts).filter(
    (_, index) => facts.title || (index > 0 && (index > 1 || !hasNothing)),
  );
  return (
    <Section
      title={t('properties.description')}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      aside={
        !draft && (
          <LinkButton
            onPress={start}
            unavailableReason={reason}
            about={t('properties.editAbout')}
            autoFocus={wasEditing}
          >
            {t('properties.edit')}
          </LinkButton>
        )
      }
    >
      {draft ? (
        <Fields
          document={document}
          facts={facts}
          draft={draft}
          onCancel={() => {
            setWasEditing(true);
            stopDescribing(id);
          }}
        />
      ) : (
        <>
          {!facts.title && (
            <>
              <Notice
                tone="info"
                title={t(hasNothing ? 'properties.noTitleOrAuthor' : 'properties.noTitle')}
                text={t('properties.noTitleText')}
              />
              <Button
                size="toolbar"
                icon={Plus}
                onPress={start}
                unavailableReason={reason}
                className="self-start"
              >
                {t(hasNothing ? 'properties.addTitleAndAuthor' : 'properties.addTitle')}
              </Button>
            </>
          )}
          <Rows rows={rows} />
        </>
      )}
    </Section>
  );
}

/**
 * Draws the fields.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {Facts} props.facts What it says now.
 * @param {import('../../stores/properties-store.js').Draft} props.draft What is typed.
 * @param {() => void} props.onCancel Goes back without a change.
 * @returns {import('react').JSX.Element} The fields and buttons.
 */
function Fields({ document: { id, name }, facts, draft, onCancel }) {
  const { t } = useTranslation();
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const { words, isWriting, problem } = draft;
  const isSame = Object.keys(changedWords(draft, facts)).length === 0;
  const file = t('properties.fileName', { name: name.replace(/\.pdf$/i, '') });
  return (
    <>
      {WORDS.map((word, index) => (
        <TextField
          key={word}
          label={t(`properties.word.${word}`)}
          value={words[word]}
          onChange={(text) => typeWord(id, word, text)}
          hasFocus={index === 0}
        />
      ))}
      <p className="flex gap-1.5 text-small text-secondary">
        <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
        {t('properties.newFile')}
      </p>
      {isSigned && (
        <p className="flex gap-1.5 text-small font-semibold text-warning-base">
          <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t('properties.signed')}
        </p>
      )}
      <div role="alert" className="empty:hidden">
        {problem && (
          <Notice tone="danger" title={t('properties.failed')} text={t(`error.${problem}`)} />
        )}
      </div>
      <p role="status" className="text-small text-secondary empty:hidden">
        {isWriting && t('properties.writing')}
      </p>
      {!isWriting && (
        <div className="flex justify-end gap-2">
          <Button onPress={onCancel}>{t('control.cancel')}</Button>
          <Button
            look="primary"
            onPress={() => void saveDescription(id, facts, file)}
            unavailableReason={isSame ? t('properties.same') : undefined}
          >
            {t('properties.save')}
          </Button>
        </div>
      )}
    </>
  );
}
