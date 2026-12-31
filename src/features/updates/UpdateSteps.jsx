/**
 * @file The three steps of an update: download, check of the signature, installing.
 */
import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { classNames } from '../../utils/class-names.js';

const STEPS = /** @type {const} */ (['download', 'verify', 'install']);

/**
 * Draws the steps in a row. A finished or failed one also says so to screen readers.
 *
 * @param {object} props
 * @param {(typeof STEPS)[number]} props.at The step that is being done.
 * @param {boolean} [props.hasFailed] Whether that step failed.
 * @returns {import('react').JSX.Element} The steps.
 */
export function UpdateSteps({ at, hasFailed = false }) {
  const { t } = useTranslation();
  const current = STEPS.indexOf(at);
  return (
    <ol aria-label={t('updates.steps')} className="flex">
      {STEPS.map((step, index) => {
        const isCurrent = index === current;
        const isDone = index < current;
        const isBad = isCurrent && hasFailed;
        const Sign = isBad ? X : isDone ? Check : null;
        return (
          <li
            key={step}
            aria-current={isCurrent ? 'step' : undefined}
            className="relative flex flex-1 flex-col items-center gap-2"
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={classNames(
                  'absolute top-3 right-[calc(50%+1rem)] left-[calc(-50%+1rem)] h-0.5 -translate-y-1/2',
                  index <= current ? 'bg-accent-base' : 'bg-line-divider',
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={classNames(
                'grid size-6 place-content-center rounded-full border text-small font-bold',
                isBad && 'border-danger-base bg-danger-base text-on-danger',
                !isBad && index <= current && 'border-accent-base bg-accent-base text-on-accent',
                index > current && 'border-line-control text-secondary',
              )}
            >
              {Sign ? <Sign size={14} strokeWidth={3} /> : index + 1}
            </span>
            <span className={isCurrent ? 'font-bold' : undefined}>
              {t(`updates.step.${step}`)}
              {Sign && (
                <span className="sr-only">
                  {', '}
                  {t(isBad ? 'updates.step.failed' : 'updates.step.done')}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
