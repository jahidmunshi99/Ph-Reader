/**
 * @file What the document says about itself, beside its signatures (S16). None of it is proof: any
 * program can write it.
 */
import { useTranslation } from 'react-i18next';
import { iso, readFacts } from '../../services/pdf/facts.js';
import { useLoaded } from '../reader/use-loaded.js';
import { writeTime } from './signature-words.js';

/**
 * Draws the list.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The list.
 */
export function DocumentFacts({ document: { id, name, pageCount } }) {
  const { t, i18n } = useTranslation();
  const facts = useLoaded(id, readFacts, null);
  const time = (/** @type {string | undefined} */ date) =>
    writeTime(iso(date ?? ''), i18n.language);
  const rows = [
    ['name', name],
    ['title', facts?.title],
    ['author', facts?.author],
    ['pages', String(pageCount)],
    ['created', time(facts?.created)],
    ['changed', time(facts?.changed)],
    ['creator', facts?.creator],
    ['producer', facts?.producer],
    ['version', facts?.version],
  ];
  return (
    <>
      <dl className="flex flex-col gap-2.5">
        {rows
          .filter(([, value]) => value)
          .map(([key, value]) => (
            <div key={key}>
              <dt className="text-small text-secondary">{t(`signatures.facts.${key}`)}</dt>
              <dd className="break-words select-text">
                <bdi>{value}</bdi>
              </dd>
            </div>
          ))}
      </dl>
      <p className="mt-4 text-small text-secondary">{t('signatures.factsText')}</p>
    </>
  );
}
