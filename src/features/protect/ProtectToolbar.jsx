/**
 * @file The toolbar of the Protect workspace (S14, S15).
 */
import {
  Lock,
  PanelRight,
  RectangleHorizontal,
  Search,
  PenLine,
  Shield,
  Signature,
  SquareDashed,
  TextSelect,
} from 'lucide-react';
import { Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { Button } from '../../components/common/Button.jsx';
import { IconToggle } from '../../components/common/Choice.jsx';
import { ToolAction, ToolButton } from '../../components/common/ToolButton.jsx';
import { useRedactStore } from '../../stores/redact-store.js';
import { useSignaturesStore } from '../../stores/signatures-store.js';
import { openPanel, useWindowStore } from '../../stores/window-store.js';
import { useIsRedactListShown } from './RedactPanel.jsx';

const ACTIONS = /** @type {const} */ ([
  { id: 'setPassword', icon: Lock },
  { id: 'securityProperties', icon: Shield },
]);

const MARKERS = /** @type {const} */ ([
  { id: 'redact', icon: TextSelect, words: 'redact.toolText' },
  { id: 'redactArea', icon: SquareDashed, words: 'redact.toolArea' },
]);

/**
 * Draws the tools.
 *
 * @returns {import('react').JSX.Element} The tools.
 */
export function ProtectToolbar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const isListShown = useIsRedactListShown();
  const search = view('redactSearch');
  const signatures = view('verifySignatures');
  const visual = view('visualSignature');
  const apply = view('redactApply');
  return (
    <>
      <Toolbar
        aria-label={t('protect.toolbar')}
        className="flex items-center gap-1 max-[90rem]:[&_[data-words]]:hidden wide:gap-1.5"
      >
        {ACTIONS.map(({ id, icon }) => (
          <ToolAction
            key={id}
            name={view(id).name}
            words={t(`protect.${id}`)}
            icon={icon}
            reason={view(id).reason}
            onPress={() => runCommand(id)}
          />
        ))}
        <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
        {MARKERS.map(({ id, icon, words }) => (
          <ToolButton
            key={id}
            name={view(id).name}
            words={t(words)}
            isRoomy
            icon={icon}
            reason={view(id).reason}
            isOn={Boolean(view(id).isCurrent)}
            onChange={() => runCommand(id)}
          />
        ))}
        <ToolAction
          name={search.name}
          words={t('redact.toolSearch')}
          icon={Search}
          reason={search.reason}
          onPress={() => runCommand('redactSearch')}
        />
        <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
        <ToolButton
          name={signatures.name}
          words={t('signatures.tool')}
          isRoomy
          icon={Signature}
          reason={signatures.reason}
          isOn={Boolean(signatures.isCurrent)}
          onChange={() => runCommand('verifySignatures')}
        />
        <ToolAction
          name={visual.name}
          words={t('visualSignature.tool')}
          icon={PenLine}
          reason={visual.reason}
          onPress={() => runCommand('visualSignature')}
        />
      </Toolbar>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-1">
        <Button
          look="primary"
          size="toolbar"
          icon={RectangleHorizontal}
          unavailableReason={apply.reason}
          onPress={() => runCommand('redactApply')}
        >
          {t('redact.toolApply')}
        </Button>
        <IconToggle
          name={t('redact.showList')}
          icon={PanelRight}
          isOn={isListShown}
          onChange={() => {
            // The list gives way to another panel; the button brings it back.
            const { panel } = useWindowStore.getState();
            const { isOpen } = useSignaturesStore.getState();
            openPanel(null);
            useSignaturesStore.setState({ isOpen: false });
            useRedactStore.setState(({ isListOpen }) => ({
              isListOpen: panel !== null || isOpen || !isListOpen,
            }));
          }}
        />
      </div>
    </>
  );
}
