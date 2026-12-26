/**
 * @file The panel on the left about the document (S05): attached files and layers.
 */
import { Eye, EyeOff, Paperclip, Save } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../../components/common/Button.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { SidePanel } from '../../components/layout/SidePanel.jsx';
import { saveAttachment } from '../../services/native/documents.js';
import { logProblem } from '../../services/native/log.js';
import { getPdf } from '../../services/pdf/engine.js';
import {
  getLayerConfig,
  listAttachments,
  listLayers,
  measureAttachments,
  readAttachment,
} from '../../services/pdf/extras.js';
import { useDocumentsStore } from '../../stores/documents-store.js';
import { toggleLeftPanel } from '../../stores/window-store.js';
import { formatSize } from '../../utils/format-size.js';
import { withViewer } from './reader-actions.js';
import { useLoaded } from './use-loaded.js';

/** @typedef {import('../../services/pdf/extras.js').Attachment} Attachment */

/** @type {Map<string, number>} */
const NO_SIZES = new Map();
/** Attached files are measured in documents up to this many bytes, because each is read for it. */
const LARGEST_TO_MEASURE = 50_000_000;
const measureNothing = () => Promise.resolve(NO_SIZES);

/**
 * Draws the panel. Use the document's number as the key.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @returns {import('react').JSX.Element} The panel.
 */
export function DocumentPanel({ id }) {
  const { t } = useTranslation();
  const attachments = useLoaded(id, listAttachments, []);
  const config = useLoaded(id, getLayerConfig, null);
  const layers = config ? listLayers(config) : [];
  const isEmpty = attachments?.length === 0 && layers.length === 0;
  return (
    <SidePanel
      title={t('reader.document.title')}
      onClose={() => toggleLeftPanel('document')}
      side="left"
      isOverPage
    >
      <div className="flex flex-col gap-6">
        {attachments && attachments.length > 0 && <Attachments id={id} attachments={attachments} />}
        {config && layers.length > 0 && <Layers config={config} layers={layers} />}
        {isEmpty && (
          <div>
            <p className="font-semibold">{t('reader.document.empty')}</p>
            <p className="text-secondary">{t('reader.document.emptyText')}</p>
          </div>
        )}
      </div>
    </SidePanel>
  );
}

/**
 * The attached files, which can only be saved.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Attachment[]} props.attachments The files.
 * @returns {import('react').JSX.Element} The section.
 */
function Attachments({ id, attachments }) {
  const { t } = useTranslation();
  const isLarge = useDocumentsStore((state) =>
    state.documents.some((item) => item.id === id && item.size > LARGEST_TO_MEASURE),
  );
  const sizes = useLoaded(id, isLarge ? measureNothing : measureAttachments, NO_SIZES);
  const [result, setResult] = useState(
    /** @type {{ name: string, code: string | null } | null} */ (null),
  );
  const save = async (/** @type {Attachment} */ { id: file, name }) => {
    const pdf = getPdf(id);
    if (!pdf) return;
    setResult(null);
    try {
      if (await saveAttachment(name, await readAttachment(pdf, file))) {
        setResult({ name, code: null });
      }
    } catch (error) {
      const code = /** @type {{ code?: string }} */ (error).code ?? 'PDF_UNREADABLE';
      setResult({ name, code });
      void logProblem('attachment', error);
    }
  };
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">
        {t('reader.document.attachments', { count: attachments.length })}
      </h3>
      <ul className="flex flex-col gap-2">
        {attachments.map((attachment) => (
          <li
            key={attachment.id}
            className="flex items-start gap-2.5 rounded-control border border-line-divider bg-surface-raised py-2 pr-2 pl-2.5"
          >
            <Paperclip size={16} aria-hidden="true" className="mt-1 shrink-0 text-secondary" />
            <div className="min-w-0 flex-1 py-0.5">
              <p className="break-words">
                <bdi>{attachment.name}</bdi>
              </p>
              {sizes?.has(attachment.id) && (
                <p className="text-small text-secondary">
                  {formatSize(sizes.get(attachment.id) ?? 0, t('app.dateLocale'))}
                </p>
              )}
              {attachment.description && (
                <p className="text-small break-words text-secondary">{attachment.description}</p>
              )}
            </div>
            <IconButton
              name={t('reader.document.save', { name: attachment.name })}
              icon={Save}
              onPress={() => save(attachment)}
            />
          </li>
        ))}
      </ul>
      <div role="status">
        {result && (
          <Notice
            tone={result.code ? 'danger' : 'success'}
            title={t(result.code ? 'reader.document.notSaved' : 'reader.document.saved', {
              name: result.name,
            })}
            text={result.code ? t(`error.${result.code}`) : ''}
          />
        )}
      </div>
      <Notice
        tone="warning"
        title={t('reader.document.neverOpened')}
        text={t('reader.document.neverOpenedText')}
      />
    </section>
  );
}

/**
 * The layers, which can be shown and hidden. The file does not change.
 *
 * @param {object} props
 * @param {import('../../services/pdf/extras.js').LayerConfig} props.config Which are shown.
 * @param {import('../../services/pdf/extras.js').Layer[]} props.layers The layers.
 * @returns {import('react').JSX.Element} The section.
 */
function Layers({ config, layers }) {
  const { t } = useTranslation();
  // The layers live in PDF.js; this only draws them again.
  const [, setTurns] = useState(0);
  const isShown = (/** @type {string} */ id) => Boolean(config.getGroup(id)?.visible);
  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-semibold">{t('reader.document.layers')}</h3>
      <ul>
        {layers.map(({ id, name, level }, index) => {
          const isOn = id !== null && isShown(id);
          const Sign = isOn ? Eye : EyeOff;
          const label = name || t('reader.untitled');
          return (
            <li key={id ?? `title ${index}`} style={{ paddingLeft: (level - 1) * 16 }}>
              {id === null ? (
                <p className="py-1 text-secondary">{label}</p>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  onClick={() => {
                    config.setVisibility(id, !isOn);
                    setTurns((turns) => turns + 1);
                    withViewer((viewer) => void viewer.updateLayers());
                  }}
                  className="flex min-h-7 w-full items-center gap-2.5 rounded-control px-1 text-left outline-2 outline-transparent hover:bg-surface-hover focus-visible:outline-accent-base"
                >
                  <Sign
                    size={16}
                    aria-hidden="true"
                    className={isOn ? 'text-accent-base' : 'text-secondary'}
                  />
                  <span className={isOn ? undefined : 'text-secondary'}>{label}</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-small text-secondary">{t('reader.document.layersText')}</p>
    </section>
  );
}
