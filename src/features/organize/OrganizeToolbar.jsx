/**
 * @file The toolbar of the Organize workspace (S09).
 */
import {
  Combine,
  CopyPlus,
  Crop,
  Droplets,
  FileInput,
  FilePlus,
  FileUp,
  Hash,
  PanelTop,
  Plus,
  Replace,
  RotateCcw,
  RotateCw,
  SquareSplitHorizontal,
  Stamp,
  Trash2,
} from 'lucide-react';
import { Separator, Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { ToolAction, ToolMenu } from '../../components/common/ToolButton.jsx';
import { useEditsStore } from '../../stores/edits-store.js';

/** What can be put on all pages, with the command that takes it away again. */
const ADDITIONS = /** @type {const} */ ([
  { id: 'headerFooter', kind: 'header', icon: PanelTop, remove: 'removeHeader' },
  { id: 'pageNumbers', kind: 'numbers', icon: Hash, remove: 'removeNumbers' },
  { id: 'watermark', kind: 'watermark', icon: Droplets, remove: 'removeWatermark' },
]);

/**
 * Draws the tools.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The tools.
 */
export function OrganizeToolbar({ document: { id: documentId } }) {
  const { t } = useTranslation();
  const stamps = useEditsStore((state) => state[documentId]?.now.stamps) ?? {};
  const present = ADDITIONS.filter(({ kind }) => stamps[kind]);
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
    // With this many tools the words need more room than elsewhere.
    <Toolbar
      aria-label={t('organize.toolbar')}
      className="flex items-center gap-1 max-[84rem]:[&_[data-words]]:hidden compact:gap-2"
    >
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
      {action('duplicatePages', CopyPlus, t('organize.duplicate'))}
      {action('deletePages', Trash2, t('organize.delete'))}
      {action('rotateLeft', RotateCcw)}
      {action('rotateRight', RotateCw)}
      {action('cropPages', Crop, t('organize.crop.title'))}
      {action('extractPages', FileUp, t('organize.extract'))}
      {action('replacePages', Replace, t('organize.replace'))}
      <ToolMenu
        name={t('organize.addToPages')}
        words={t('organize.addToPages')}
        icon={Stamp}
        isOn={false}
        reason={view('watermark').reason}
        options={[
          ...ADDITIONS.map(({ id, kind, icon }) => ({
            id,
            label: view(id).name,
            icon,
            note: stamps[kind] && t('organize.inFile'),
          })),
          ...present.map(({ kind, remove }, index) => ({
            id: remove,
            label: t(`organize.remove.${kind}`),
            icon: Trash2,
            isApart: index === 0,
          })),
        ]}
        onChoose={runCommand}
      />
      <Separator orientation="vertical" className="h-5 w-px bg-line-divider" />
      {action('combineFiles', Combine, t('organize.combine'))}
      {action('splitFile', SquareSplitHorizontal, t('organize.split'))}
    </Toolbar>
  );
}
