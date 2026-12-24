/**
 * @file Buttons that take a tool, alone or from a list, for the toolbars of the workspaces.
 */
import { ChevronDown } from 'lucide-react';
import { Fragment } from 'react';
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
  ToggleButton,
} from 'react-aria-components';
import { classNames } from '../../utils/class-names.js';
import { availability } from './Button.jsx';
import { Tooltip } from './Tooltip.jsx';

/**
 * @typedef {import('lucide-react').LucideIcon} LucideIcon
 *
 * @typedef {object} ToolOption
 * @property {string} id What is given back when it is chosen.
 * @property {string} label Its name.
 * @property {LucideIcon} [icon] Its icon.
 * @property {string} [note] A few words at the end.
 * @property {string} [reason] Why it cannot be used; it stands in the place of the note.
 * @property {boolean} [isApart] Whether a line is above it.
 */

const TOOL =
  'focus-ring inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-control border border-transparent px-1.75 whitespace-nowrap ';
const TOOL_ON = 'border-accent-base bg-accent-soft text-accent-base';

/**
 * A button that takes a tool or puts it away.
 *
 * @param {object} props
 * @param {string} props.name What it is.
 * @param {LucideIcon} props.icon Its icon.
 * @param {string} [props.words] Words beside the icon.
 * @param {boolean} [props.isRoomy] Shows the words only when the window is wide enough.
 * @param {string} [props.detail] A second line in the tooltip.
 * @param {string} [props.reason] Why it cannot be used.
 * @param {boolean} props.isOn Whether it is in use.
 * @param {() => void} props.onChange Takes it or puts it away. Not called while it cannot be used.
 * @param {string} [props.className] Extra classes.
 * @returns {import('react').JSX.Element} The button.
 */
export function ToolButton({
  name,
  icon: Icon,
  words,
  isRoomy,
  detail,
  reason,
  isOn,
  onChange,
  className,
}) {
  return (
    <Tooltip text={name} detail={reason ?? detail}>
      <ToggleButton
        aria-label={words && !isRoomy ? undefined : name}
        aria-disabled={reason ? true : undefined}
        isSelected={isOn}
        onChange={() => {
          if (!reason) onChange();
        }}
        className={classNames(
          TOOL,
          reason ? 'text-tertiary' : isOn ? TOOL_ON : 'data-hovered:bg-surface-hover',
          className,
        )}
      >
        <Icon size={16} aria-hidden="true" />
        {words && (
          <span
            data-words={isRoomy ? true : undefined}
            className={classNames('font-medium', isRoomy && 'max-compact:hidden')}
          >
            {words}
          </span>
        )}
      </ToggleButton>
    </Tooltip>
  );
}

/**
 * A button that does something at once, or asks first.
 *
 * @param {object} props
 * @param {string} props.name What it does.
 * @param {LucideIcon} props.icon Its icon.
 * @param {string} [props.words] Words beside the icon, when the window is wide enough.
 * @param {string} [props.detail] A second line in the tooltip.
 * @param {string} [props.reason] Why it cannot be used.
 * @param {() => void} props.onPress Does it. Not called while it cannot be used.
 * @returns {import('react').JSX.Element} The button.
 */
export function ToolAction({ name, icon: Icon, words, detail, reason, onPress }) {
  return (
    <Tooltip text={name} detail={reason ?? detail}>
      <Button
        {...availability(reason, onPress)}
        aria-label={name}
        className={classNames(TOOL, reason ? 'text-tertiary' : 'data-hovered:bg-surface-hover')}
      >
        <Icon size={16} aria-hidden="true" />
        {words && (
          <span data-words className="font-medium max-compact:hidden">
            {words}
          </span>
        )}
      </Button>
    </Tooltip>
  );
}

/**
 * A button that opens a list of tools of one sort.
 *
 * @param {object} props
 * @param {string} props.name What it is for, or the tool that is in use.
 * @param {LucideIcon} props.icon Its icon.
 * @param {string} [props.words] Words beside the icon, when the window is wide enough.
 * @param {boolean} props.isOn Whether one of them is in use.
 * @param {string | undefined} props.reason Why they cannot be used.
 * @param {ToolOption[]} props.options The tools.
 * @param {(id: string) => void} props.onChoose Takes one.
 * @returns {import('react').JSX.Element} The button with its list.
 */
export function ToolMenu({ name, icon: Icon, words, isOn, reason, options, onChoose }) {
  return (
    <MenuTrigger>
      <Tooltip text={name} detail={reason}>
        <Button
          aria-label={name}
          isDisabled={Boolean(reason)}
          className={classNames(
            TOOL,
            reason ? 'text-tertiary' : isOn ? TOOL_ON : 'data-hovered:bg-surface-hover',
          )}
        >
          <Icon size={16} aria-hidden="true" />
          {words && (
            <span data-words className="font-medium max-compact:hidden">
              {words}
            </span>
          )}
          <ChevronDown size={12} aria-hidden="true" />
        </Button>
      </Tooltip>
      <Popover
        offset={4}
        className="min-w-44 rounded-notification border border-line-divider bg-surface-raised p-1 shadow-popover"
      >
        <Menu className="outline-none" onAction={(key) => onChoose(String(key))}>
          {options.map(({ id, label, icon: Sign, note, reason: why, isApart }) => (
            <Fragment key={id}>
              {isApart && <Separator className="my-1 h-px bg-line-divider" />}
              <MenuItem
                id={id}
                textValue={label}
                isDisabled={Boolean(why)}
                className="flex min-h-7.5 items-center gap-2.5 rounded-control px-3 text-primary outline-none data-disabled:text-tertiary data-focused:bg-accent-soft"
              >
                {Sign && <Sign size={16} aria-hidden="true" />}
                {label}
                {(why ?? note) && (
                  <span className="ml-auto pl-6 text-small text-secondary">{why ?? note}</span>
                )}
              </MenuItem>
            </Fragment>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
