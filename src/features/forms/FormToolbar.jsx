/**
 * @file The toolbar for filling in a form (S13).
 */
import { Eye, PanelRight, Printer, Save, Trash2 } from 'lucide-react';
import { Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { IconToggle } from '../../components/common/Choice.jsx';
import { ToolAction, ToolButton } from '../../components/common/ToolButton.jsx';
import { useFormStore } from '../../stores/form-store.js';
import { openPanel, useWindowStore } from '../../stores/window-store.js';
import { useIsFieldListShown } from './FieldsPanel.jsx';

/**
 * Draws the tools.
 *
 * @returns {import('react').JSX.Element} The tools.
 */
export function FormToolbar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const isListShown = useIsFieldListShown();
  const [highlight, clear, print, save] = [
    view('highlightFields'),
    view('clearForm'),
    view('print'),
    view('saveFilled'),
  ];
  return (
    <>
      <Toolbar aria-label={t('forms.toolbar')} className="flex items-center gap-1 wide:gap-1.5">
        <ToolButton
          name={highlight.name}
          words={highlight.name}
          isRoomy
          icon={Eye}
          reason={highlight.reason}
          isOn={Boolean(highlight.isCurrent)}
          onChange={() => runCommand('highlightFields')}
        />
        <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
        <ToolAction
          name={clear.name}
          words={t('forms.clear')}
          icon={Trash2}
          reason={clear.reason}
          onPress={() => runCommand('clearForm')}
        />
        <ToolAction
          name={print.name}
          icon={Printer}
          detail={print.keys}
          reason={print.reason}
          onPress={() => runCommand('print')}
        />
      </Toolbar>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-1">
        <Button
          look="primary"
          size="toolbar"
          icon={Save}
          unavailableReason={save.reason}
          onPress={() => runCommand('saveFilled')}
        >
          {save.name}
        </Button>
        <IconToggle
          name={t('forms.showList')}
          icon={PanelRight}
          isOn={isListShown}
          onChange={() => {
            // The list gives way to another panel; the button brings it back.
            const { panel } = useWindowStore.getState();
            openPanel(null);
            useFormStore.setState(({ isListOpen }) => ({
              isListOpen: panel !== null || !isListOpen,
            }));
          }}
        />
      </div>
    </>
  );
}
