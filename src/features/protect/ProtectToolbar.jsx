/**
 * @file The toolbar of the Protect workspace (S14).
 */
import { Lock, Shield } from 'lucide-react';
import { Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { ToolAction } from '../../components/common/ToolButton.jsx';

const ACTIONS = /** @type {const} */ ([
  { id: 'setPassword', icon: Lock },
  { id: 'securityProperties', icon: Shield },
]);

/**
 * Draws the tools.
 *
 * @returns {import('react').JSX.Element} The tools.
 */
export function ProtectToolbar() {
  const { t } = useTranslation();
  const view = useCommandView();
  return (
    <Toolbar aria-label={t('protect.toolbar')} className="flex items-center gap-1 compact:gap-2">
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
    </Toolbar>
  );
}
