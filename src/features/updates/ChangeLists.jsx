/**
 * @file What is different in a newer version, in short lists.
 */
import { useTranslation } from 'react-i18next';

/**
 * Draws a list for each kind of change that there is.
 *
 * @param {object} props
 * @param {import('../../services/native/updates.js').News['changes']} props.changes The changes.
 * @returns {import('react').JSX.Element} The lists.
 */
export function ChangeLists({ changes }) {
  const { t } = useTranslation();
  const kinds = /** @type {const} */ (['new', 'fixed']).filter((kind) => changes[kind].length > 0);
  if (kinds.length === 0) return <p>{t('updates.noChanges')}</p>;
  return (
    <>
      {kinds.map((kind) => (
        <div key={kind} className="not-first:mt-3">
          <h3 className="font-bold">{t(`updates.${kind}`)}</h3>
          <ul className="mt-1 list-disc pl-4 marker:text-tertiary">
            {changes[kind].map((item) => (
              <li key={item} className="py-0.5">
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
