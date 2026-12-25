/**
 * @file The Properties panel (S17): what the document says about itself and what is known about its
 * file. It stays open while other pages or documents are shown.
 */
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LinkButton } from '../../components/common/Button.jsx';
import { SidePanel } from '../../components/layout/SidePanel.jsx';
import { logProblem } from '../../services/native/log.js';
import { readContents } from '../../services/pdf/contents.js';
import { readFacts } from '../../services/pdf/facts.js';
import { useEditsStore } from '../../stores/edits-store.js';
import { openPanel } from '../../stores/window-store.js';
import { useProtection } from '../protect/SecurityDialog.jsx';
import { useLoaded } from '../reader/use-loaded.js';
import { Description } from './Description.jsx';
import { Fonts, InThisFile, Security } from './Details.jsx';
import {
  contentsRows,
  descriptionRows,
  fileRows,
  fontRows,
  securityRows,
} from './property-rows.js';
import { Rows, Section } from './Section.jsx';
import { useFonts, usePageSize } from './use-details.js';

/** @typedef {import('../../stores/documents-store.js').OpenDocument} OpenDocument */

/** @type {import('../../services/pdf/facts.js').Facts} */
const NO_FACTS = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
  creator: '',
  producer: '',
  created: '',
  changed: '',
  version: '',
  packet: null,
};

/** For {@link useLoaded}, where null means that it is still read. */
const FAILED = /** @type {const} */ ('failed');

/** @type {(pdf: import('../../services/pdf/engine.js').Pdf) => Promise<import('../../services/pdf/contents.js').Contents | typeof FAILED>} */
const readOrFail = readContents;

/**
 * Draws the panel. Use the document's number as the key.
 *
 * @param {object} props
 * @param {OpenDocument} props.document A ready document.
 * @returns {import('react').JSX.Element} The panel.
 */
export function PropertiesPanel({ document }) {
  const { t, i18n } = useTranslation();
  const facts = useLoaded(document.id, readFacts, NO_FACTS);
  const pageSize = usePageSize(document);
  const security = useProtection(document.id);
  const fonts = useFonts(document.id);
  const contents = useLoaded(document.id, readOrFail, FAILED);
  // Reading the protection also starts reading this.
  const edits = useEditsStore((state) => state[document.id]);
  const isSigned = edits?.state === 'ready' ? edits.isSigned : null;
  const isReading =
    !contents ||
    !(security.found ?? security.problem) ||
    !(fonts.fonts ?? fonts.problem) ||
    !edits ||
    edits.state === 'reading';
  const [isFileOpen, setIsFileOpen] = useState(true);
  return (
    <SidePanel title={t('properties.title')} onClose={() => openPanel(null)} isOverPage>
      {facts ? (
        <>
          <Description document={document} facts={facts} />
          <Section
            title={t('properties.file')}
            isOpen={isFileOpen}
            onToggle={() => setIsFileOpen(!isFileOpen)}
          >
            <Rows rows={fileRows(t, i18n.language, document, facts, pageSize)} />
          </Section>
          <Security security={security} />
          <Fonts found={fonts} />
          <InThisFile contents={contents} isSigned={isSigned} />
          <CopyAll
            isReading={isReading}
            write={() =>
              [
                descriptionRows(t, facts),
                fileRows(t, i18n.language, document, facts, pageSize),
                security.found ? securityRows(t, security.found) : [],
                fonts.fonts ? fontRows(t, fonts.fonts) : [],
                contents && contents !== 'failed' ? contentsRows(t, contents, isSigned) : [],
              ]
                .filter((rows) => rows.length > 0)
                .map((rows) => rows.map((row) => row.join(': ')).join('\n'))
                .join('\n\n')
            }
          />
        </>
      ) : (
        <p role="status" className="appear-late text-secondary">
          {t('properties.reading')}
        </p>
      )}
    </SidePanel>
  );
}

/**
 * Copies all properties as text.
 *
 * @param {object} props
 * @param {() => string} props.write Writes the text.
 * @param {boolean} props.isReading Whether something is not known yet.
 * @returns {import('react').JSX.Element} The link, and what came of it.
 */
function CopyAll({ write, isReading }) {
  const { t } = useTranslation();
  const [result, setResult] = useState(/** @type {'copied' | 'copyFailed' | null} */ (null));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(write());
      setResult('copied');
    } catch (error) {
      setResult('copyFailed');
      void logProblem('copy', error);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 pt-3">
      <LinkButton
        icon={Copy}
        onPress={() => void copy()}
        unavailableReason={isReading ? t('properties.reading') : undefined}
      >
        {t('properties.copy')}
      </LinkButton>
      <p role="status" className="text-small text-secondary">
        {result && t(`properties.${result}`)}
      </p>
    </div>
  );
}
