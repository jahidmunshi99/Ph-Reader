/**
 * @file The toolbar of the Organize workspace (S09).
 */
import {
  Combine,
  FileInput,
  FilePlus,
  FileUp,
  Plus,
  Replace,
  RotateCcw,
  RotateCw,
  SquareSplitHorizontal,
  Trash2,
} from 'lucide-react';
import { Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { ToolAction, ToolMenu } from '../../components/common/ToolButton.jsx';

/**
 * Draws the tools.
 *
 * @returns {import('react').JSX.Element} The tools.
 */
export function OrganizeToolbar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const action = (
    /** @type {string} */ id,
    /** @type {import('lucide-react').LucideIcon} */ icon,
    /** @type {string} */ words = '',
  ) => {
    const { name, reason } = view(id);
    return (
      <ToolAction
        name={name}
        words={words || undefined}
        icon={icon}
        reason={reason}
        onPress={() => runCommand(id)}
      />
    );
  };
  return (
    <Toolbar aria-label={t('organize.toolbar')} className="flex items-center gap-1 compact:gap-2">
      <ToolMenu
        name={t('organize.insert')}
        words={t('organize.insert')}
        icon={Plus}
        isOn={false}
        reason={view('insertBlank').reason}
        options={[
          { id: 'insertBlank', label: t('organize.blank'), icon: FilePlus },
          { id: 'insertPages', label: t('organize.fromFile'), icon: FileInput },
        ]}
        onChoose={runCommand}
      />
      {action('deletePages', Trash2, t('organize.delete'))}
      {action('rotateLeft', RotateCcw)}
      {action('rotateRight', RotateCw)}
      {action('extractPages', FileUp, t('organize.extract'))}
      {action('replacePages', Replace, t('organize.replace'))}
      <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
      {action('combineFiles', Combine, t('organize.combine'))}
      {action('splitFile', SquareSplitHorizontal, t('organize.split'))}
    </Toolbar>
  );
}
