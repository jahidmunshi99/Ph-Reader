/**
 * @file The toolbar of the Process workspace (S12, S18). Convert and Export are not built yet.
 */
import { ArrowRightLeft, PanelRight, ScanText, Upload } from 'lucide-react';
import { Toolbar } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { runCommand } from '../../app/commands/registry.js';
import { useCommandView } from '../../app/commands/use-command.js';
import { IconToggle } from '../../components/common/Choice.jsx';
import { ToolAction } from '../../components/common/ToolButton.jsx';
import { activeDocument, useDocumentsStore } from '../../stores/documents-store.js';
import { jobOf, useRecogniseStore } from '../../stores/recognise-store.js';
import { openPanel, useWindowStore } from '../../stores/window-store.js';
import { useIsRecognisedShown } from './RecognisedPanel.jsx';

const ACTIONS = /** @type {const} */ ([
  { id: 'recogniseText', icon: ScanText, words: 'recognise.tool' },
  { id: 'convert', icon: ArrowRightLeft, words: 'recognise.convert' },
  { id: 'export', icon: Upload, words: 'recognise.export' },
]);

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
  return (
    <>
      <Toolbar
        aria-label={t('recognise.toolbar')}
        className="flex min-w-0 flex-1 items-center gap-1 wide:gap-1.5"
      >
        {ACTIONS.map(({ id, icon, words }) => (
          <ToolAction
            key={id}
            name={view(id).name}
            words={t(words)}
            icon={icon}
            reason={view(id).reason}
            onPress={() => runCommand(id)}
          />
        ))}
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
