/**
 * @file The parts of the Properties panel (S17): a section that opens and closes, and its rows.
 */
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useId } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { classNames } from '../../utils/class-names.js';

/**
 * A section with a title that opens and closes it.
 *
 * @param {object} props
 * @param {string} props.title What it is about.
 * @param {boolean} props.isOpen Whether its content is shown.
 * @param {() => void} props.onToggle Opens or closes it.
 * @param {import('react').ReactNode} [props.aside] What stands at the right of the title.
 * @param {import('react').ReactNode} props.children The content.
 * @returns {import('react').JSX.Element} The section.
 */
export function Section({ title, isOpen, onToggle, aside, children }) {
  const id = useId();
  const Arrow = isOpen ? ChevronDown : ChevronRight;
  return (
    <section className="border-b border-line-divider py-2 first:pt-0">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3>
          <AriaButton
            aria-expanded={isOpen}
            aria-controls={isOpen ? id : undefined}
            onPress={onToggle}
            className="focus-ring flex min-h-6 items-center gap-1.5 rounded-key pr-1 font-semibold"
          >
            <Arrow size={16} aria-hidden="true" />
            {title}
          </AriaButton>
        </h3>
        {aside}
      </div>
      {isOpen && (
        <div id={id} className="flex flex-col gap-2 pt-1 pb-1.5">
          {children}
        </div>
      )}
    </section>
  );
}

/**
 * A list of names and what belongs to them.
 *
 * @param {object} props
 * @param {(readonly [string, string])[]} props.rows The names and values.
 * @param {boolean} [props.isWide] Gives the names more space.
 * @param {Record<string, import('react').ReactNode>} [props.after] What follows a value, by its name.
 * @returns {import('react').JSX.Element} The list.
 */
export function Rows({ rows, isWide, after }) {
  return (
    <dl className="flex flex-col gap-1.5">
      {rows.map(([name, value]) => (
        <div key={name} className="flex gap-2">
          <dt
            className={classNames(
              'shrink-0 text-small leading-5 text-secondary',
              isWide ? 'w-39' : 'w-26',
            )}
          >
            {name}
          </dt>
          <dd className="min-w-0 flex-1 break-words select-text">
            <bdi>{value}</bdi>
            {after?.[name] && <> · {after[name]}</>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
