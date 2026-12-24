/**
 * @file The narrow strip between the pages and what is beside them. Pressing it hides or shows that
 * side.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { classNames } from '../../utils/class-names.js';
import { Tooltip } from '../common/Tooltip.jsx';

/**
 * Draws the strip. Its arrow points to where the side will go.
 *
 * @param {object} props
 * @param {'left' | 'right'} props.side Which side it belongs to.
 * @returns {import('react').JSX.Element} The button.
 */
export function SideHandle({ side }) {
  const { t } = useTranslation();
  const { keys, isCurrent: isOpen } = useCommandView()(`${side}Side`);
  const Sign = (side === 'left') === isOpen ? ChevronLeft : ChevronRight;
  const name = t(`window.side.${side}.${isOpen ? 'hide' : 'show'}`);
  return (
    <Tooltip text={name} detail={keys} placement={side === 'left' ? 'right' : 'left'}>
      <Button
        aria-label={name}
        onPress={() => runCommand(`${side}Side`)}
        className={classNames(
          'focus-ring state-surface-chrome grid w-3.5 shrink-0 place-content-center border-line-divider -outline-offset-2',
          side === 'left' ? 'border-r' : 'border-l',
        )}
      >
        <Sign size={14} aria-hidden="true" />
      </Button>
    </Tooltip>
  );
}
