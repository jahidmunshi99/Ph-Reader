/**
 * @file Takes the images out of a document, as they are inside it (S18).
 */
import { Images } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { TextField } from '../../components/common/Field.jsx';
import { stemOf } from '../../services/export/names.js';
import { exportPictures } from '../../stores/export-store.js';
import { showDialog } from '../../stores/window-store.js';
import { usePagesChoice } from './PagesChoice.jsx';
import { useSaveIn } from './SaveIn.jsx';

/**
 * Draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function PicturesDialog({ document }) {
  const { t } = useTranslation();
  const { pages, choice } = usePagesChoice(document);
  const { folder, saveIn } = useSaveIn(document.id);
  const [start, setStart] = useState(t('convert.pictures.start', { name: stemOf(document.name) }));
  const [hasSmall, setHasSmall] = useState(false);
  const close = () => showDialog(null);
  const run = () => {
    if (pages) void exportPictures(document, { pages, start: start.trim(), folder, hasSmall });
  };
  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('convert.pictures.title')}
      icon={Images}
      actions={
        <>
          <Button onPress={close}>{t('control.cancel')}</Button>
          <Button
            look="primary"
            onPress={run}
            unavailableReason={pages?.length ? undefined : t('convert.noPages')}
          >
            {t('convert.pictures.button')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-secondary">{t('convert.pictures.about')}</p>
        {choice}
        <Checkbox isChecked={hasSmall} onChange={setHasSmall}>
          {t('convert.pictures.small')}
        </Checkbox>
        {saveIn}
        <TextField
          label={t('convert.pictures.names')}
          value={start}
          onChange={setStart}
          help={t('convert.pictures.namesHelp')}
        />
      </div>
    </Dialog>
  );
}
