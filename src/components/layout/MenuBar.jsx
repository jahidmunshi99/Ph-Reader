/**
 * @file The menu bar of the window on Windows. On macOS the same menus are in the system menu bar.
 *
 * It follows the WAI-ARIA menu bar pattern: one stop with Tab, arrows move between the menus, Alt or
 * F10 goes to it and back, and so does an arrow to the side while Alt is held. Commands that cannot be used stay reachable and say why.
 */
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { MENUS, runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { classNames } from '../../utils/class-names.js';

/**
 * Draws the menu bar.
 *
 * @returns {import('react').JSX.Element} The menu bar.
 */
export function MenuBar() {
  const { t } = useTranslation(['commands', 'common']);
  const view = useCommandView();
  const [openIndex, setOpenIndex] = useState(/** @type {number | null} */ (null));
  const [currentIndex, setCurrentIndex] = useState(0);
  // Alt is no key to React Aria, so after a click it would show no focus ring.
  const [isReachedByAlt, setIsReachedByAlt] = useState(false);
  const triggers = useRef(/** @type {(HTMLButtonElement | null)[]} */ ([]));
  const cameFrom = useRef(/** @type {HTMLElement | null} */ (null));

  const goBack = () => {
    setOpenIndex(null);
    // After the popover has given the focus to its own button.
    requestAnimationFrame(() => {
      if (cameFrom.current?.isConnected) cameFrom.current.focus();
      cameFrom.current = null;
    });
  };

  useAltKey(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && triggers.current.some((button) => button === active)) {
      goBack();
      return;
    }
    cameFrom.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setIsReachedByAlt(true);
    triggers.current[currentIndex]?.focus();
  });

  const move = (/** @type {number} */ step) => {
    const next = (currentIndex + step + MENUS.length) % MENUS.length;
    setCurrentIndex(next);
    if (openIndex === null) triggers.current[next]?.focus();
    else setOpenIndex(next);
  };

  const onKeyDown = (/** @type {import('react').KeyboardEvent} */ event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step) {
      event.preventDefault();
      event.stopPropagation();
      move(step);
    } else if (event.key === 'Escape' && openIndex === null) {
      goBack();
    }
  };

  return (
    <div
      role="menubar"
      tabIndex={-1}
      aria-label={t('common:window.menuBar')}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsReachedByAlt(false);
      }}
      onPointerDown={() => setIsReachedByAlt(false)}
      className="flex items-center"
    >
      {MENUS.map((menu, index) => (
        <MenuTrigger
          key={menu.id}
          isOpen={openIndex === index}
          onOpenChange={(isOpen) => {
            setCurrentIndex(index);
            setOpenIndex(isOpen ? index : (now) => (now === index ? null : now));
          }}
        >
          <Button
            ref={(element) => {
              triggers.current[index] = element;
            }}
            onHoverStart={() => {
              if (openIndex === null) return;
              setCurrentIndex(index);
              setOpenIndex(index);
            }}
            render={(props) => (
              <button {...props} role="menuitem" tabIndex={index === currentIndex ? 0 : -1} />
            )}
            className={classNames(
              'focus-ring state-overlay min-h-6 rounded-key px-2.5 text-primary outline-offset-0',
              openIndex === index && 'bg-surface-hover',
              isReachedByAlt && index === currentIndex && 'bg-surface-hover outline-accent-base',
            )}
          >
            {t(`menu.${menu.id}`)}
          </Button>
          <Popover
            isNonModal
            placement="bottom start"
            offset={2}
            className="max-h-[80vh] min-w-72 overflow-y-auto rounded-notification border border-line-divider bg-surface-raised p-1.5 shadow-popover"
          >
            <div onKeyDownCapture={onKeyDown}>
              <Menu aria-label={t(`menu.${menu.id}`)} autoFocus="first" className="outline-none">
                {menu.groups.map((group, groupIndex) => (
                  <MenuSection key={group[0]?.id} aria-label={t(`menu.${menu.id}`)}>
                    {groupIndex > 0 && (
                      <Separator className="mx-1 my-1.5 border-t border-line-divider" />
                    )}
                    {group.map(({ id }) => (
                      <CommandItem
                        key={id}
                        command={view(id)}
                        onRun={() => {
                          goBack();
                          runCommand(id);
                        }}
                      />
                    ))}
                  </MenuSection>
                ))}
              </Menu>
            </div>
          </Popover>
        </MenuTrigger>
      ))}
    </div>
  );
}

/**
 * One command in a menu.
 *
 * @param {object} props
 * @param {import('../../app/commands/use-command.js').CommandView} props.command What to show.
 * @param {() => void} props.onRun Runs it.
 * @returns {import('react').JSX.Element} The item.
 */
function CommandItem({ command, onRun }) {
  const { name, keys, reason, isCurrent } = command;
  return (
    <MenuItem
      id={command.id}
      textValue={name}
      shouldCloseOnSelect={!reason}
      onAction={() => {
        if (!reason) onRun();
      }}
      render={(props) => {
        const own = /** @type {import('react').ComponentProps<'div'>} */ (
          /** @type {unknown} */ (props)
        );
        return (
          <div
            {...own}
            aria-disabled={reason ? true : undefined}
            aria-current={isCurrent || undefined}
          />
        );
      }}
      className="flex min-h-7.5 items-center gap-2.5 rounded-control px-2 text-primary outline-none data-focused:bg-accent-soft"
    >
      <span className="grid size-4 shrink-0 place-content-center">
        {isCurrent && <Check size={16} aria-hidden="true" />}
      </span>
      <span className={classNames('flex-1', reason && 'text-tertiary')}>{name}</span>
      <span className="text-small text-secondary">{reason ?? keys}</span>
    </MenuItem>
  );
}

/**
 * Calls back when Alt is pressed and let go alone, when an arrow to the side is pressed while Alt is
 * held, or when F10 is pressed. Alt is kept from Windows, which would open the window's own menu.
 *
 * @param {() => void} onKey What to do.
 */
function useAltKey(onKey) {
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    let isAlone = false;
    const onDown = (/** @type {KeyboardEvent} */ event) => {
      const isAltArrow = isAlone && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
      isAlone = event.key === 'Alt' && !event.ctrlKey && !event.shiftKey;
      if (isAlone) event.preventDefault();
      if (!isAltArrow && (event.key !== 'F10' || event.shiftKey)) return;
      event.preventDefault();
      latest.current();
    };
    const onUp = (/** @type {KeyboardEvent} */ event) => {
      if (event.key !== 'Alt' || !isAlone) return;
      event.preventDefault();
      isAlone = false;
      latest.current();
    };
    const cancel = () => {
      isAlone = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', cancel);
    window.addEventListener('pointerdown', cancel);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pointerdown', cancel);
    };
  }, []);
}
