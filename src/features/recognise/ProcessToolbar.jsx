/**
 * @file The toolbar of the Process workspace (S12, S18).
 */
import {
  ArrowRightLeft,
  FileArchive,
  FileInput,
  FileText,
  FileType,
  Image,
  ImagePlus,
  Images,
  PanelRight,
  ScanText,
  Upload,
} from 'lucide-react';
import { Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconToggle } from '../../components/common/Choice.jsx';
import { ToolAction, ToolMenu } from '../../components/common/ToolButton.jsx';
import { activeDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { jobOf, useRecogniseStore } from '../../stores/recognise-store.js';
import { openPanel, useWindowStore } from '../../stores/window-store.js';
import { useIsRecognisedShown } from './RecognisedPanel.jsx';

const CONVERT = [
  { id: 'imagesToPdf', icon: ImagePlus },
  { id: 'textToPdf', icon: FileType },
  { id: 'officeToPdf', icon: FileInput },
  { id: 'makeSmaller', icon: FileArchive, isApart: true },
];
const EXPORT = [
  { id: 'exportImages', icon: Image },
  { id: 'exportText', icon: FileText },
  { id: 'exportPictures', icon: Images },
];

/**
 * Draws the tools.
 *
 * @returns {import('react').JSX.Element} The tools.
 */
export function ProcessToolbar() {
  const { t } = useTranslation();
  const view = useCommandView();
  const id = useDocumentsStore((state) => activeDocument(state)?.id);
  const hasList = useRecogniseStore((state) => jobOf(state, id) !== null);
  const isShown = useIsRecognisedShown(id);
  const toOptions = (/** @type {typeof CONVERT} */ commands) =>
    commands.map((command) => {
      const { name, reason } = view(command.id);
      return { ...command, label: name, reason };
    });
  return (
    <>
      <Toolbar
        aria-label={t('recognise.toolbar')}
        className="flex min-w-0 flex-1 items-center gap-1 wide:gap-1.5"
      >
        <ToolAction
          name={view('recogniseText').name}
          words={t('recognise.tool')}
          icon={ScanText}
          reason={view('recogniseText').reason}
          onPress={() => runCommand('recogniseText')}
        />
        <ToolMenu
          name={t('convert.convert')}
          words={t('convert.convert')}
          icon={ArrowRightLeft}
          isOn={false}
          reason={undefined}
          options={toOptions(CONVERT)}
          onChoose={runCommand}
        />
        <ToolMenu
          name={t('convert.export')}
          words={t('convert.export')}
          icon={Upload}
          isOn={false}
          reason={undefined}
          options={toOptions(EXPORT)}
          onChoose={runCommand}
        />
      </Toolbar>
      {hasList && (
        <IconToggle
          name={t('recognise.showList')}
          icon={PanelRight}
          isOn={isShown}
          onChange={() => {
            // The list gives way to another panel; the button brings it back.
            const { panel } = useWindowStore.getState();
            openPanel(null);
            useRecogniseStore.setState(({ isListOpen }) => ({
              isListOpen: panel !== null || !isListOpen,
            }));
          }}
        />
      )}
    </>
  );
}
