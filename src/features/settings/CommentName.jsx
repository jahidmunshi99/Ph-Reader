/**
 * @file The field for the name in comments.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeSettings, useSettingsStore } from '../../stores/settings-store.js';

/** Longest name; more would only fill the file. */
const LONGEST = 80;

/**
 * Draws the field. It is saved when the person leaves it.
 *
 * @returns {import('react').JSX.Element} The field.
 */
export function CommentName() {
  const { t } = useTranslation();
  const { settings, accountName } = useSettingsStore();
  const [draft, setDraft] = useState(settings.commentName);
  const save = () => {
    const commentName = draft.trim();
    if (commentName !== settings.commentName) void changeSettings({ commentName });
  };
  return (
    <input
      aria-label={t('settings.commentName.name')}
      aria-describedby="commentName-text"
      value={draft}
      placeholder={accountName}
      maxLength={LONGEST}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') save();
      }}
      className="min-h-8 w-52 rounded-control border border-line-control bg-surface-raised px-2.5 text-primary outline-2 -outline-offset-1 outline-transparent select-text placeholder:text-secondary focus:border-accent-base focus:outline-accent-base"
    />
  );
}
