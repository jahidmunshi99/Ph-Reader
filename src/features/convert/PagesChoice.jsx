/**
 * @file Which pages an export takes: all, the one on the screen, or some.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioGroup } from '../../components/common/Choice.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { pagesBetween, readPageRanges } from '../../services/pdf/page-ranges.js';

/**
 * Keeps the choice and draws it.
 *
 * @param {import('../../stores/documents-store.js').OpenDocument} document A ready document.
 * @returns {{ pages: number[] | null, choice: import('react').JSX.Element }} The pages, or null when
 *   they are not written well, and what the person sees.
 */
export function usePagesChoice({ pageCount, view }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState(/** @type {'all' | 'current' | 'range'} */ ('all'));
  const [range, setRange] = useState('');
  const pages = {
    all: () => pagesBetween(1, pageCount),
    current: () => [view.page],
    range: () => readPageRanges(range, pageCount),
  }[kind]();
  const choice = (
    <div>
      <RadioGroup
        name={t('convert.pages')}
        value={kind}
        onChange={setKind}
        className="flex flex-wrap gap-x-6 gap-y-0.5"
        options={[
          { value: 'all', label: t('convert.all', { count: pageCount }) },
          { value: 'current', label: t('convert.current', { page: view.page }) },
          { value: 'range', label: t('convert.range') },
        ]}
      />
      {kind === 'range' && (
        <div className="mt-1.5">
          <TextField
            label={t('convert.rangeLabel')}
            value={range}
            onChange={setRange}
            hasFocus
            help={t('convert.rangeHelp')}
            error={range && !pages ? t('convert.rangeWrong', { count: pageCount }) : undefined}
          />
        </div>
      )}
    </div>
  );
  return { pages, choice };
}
