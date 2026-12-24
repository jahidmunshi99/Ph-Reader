/**
 * @file The panel about digital signatures (S16): five separate answers for each signature, and the
 * revisions of the file. It never says with one sign that a signature is good.
 */
import {
  Check,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Clock,
  Info,
  Layers,
  Signature,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button as AriaButton, Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, LinkButton } from '../../components/common/Button.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { hasChanges, useEditsStore } from '../../stores/edits-store.js';
import {
  checkSignatures,
  chooseSignature,
  useSignaturesStore,
} from '../../stores/signatures-store.js';
import { showDialog, useWindowStore } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { withViewer } from '../reader/reader-actions.js';
import { CertificateDialog } from './CertificateDialog.jsx';
import { DocumentFacts } from './DocumentFacts.jsx';
import { SecuritySummary } from './SecurityDialog.jsx';
import { checksOf, isUnchanged, writeChanges, writeTime } from './signature-words.js';
import { VersionDialog } from './VersionDialog.jsx';

/**
 * @typedef {import('../../services/native/signatures.js').Signature} SignatureFound
 * @typedef {import('../../services/native/signatures.js').Signatures} Signatures
 * @typedef {import('./signature-words.js').Tone} Tone
 * @typedef {{ revision: number, compareWith: SignatureFound | null }} Version What the dialog shows.
 */

const PARTS = /** @type {const} */ (['signatures', 'security', 'document']);

/** @type {Record<Tone, { icon: import('lucide-react').LucideIcon, look: string }>} */
const TONES = {
  good: { icon: Check, look: 'bg-success-soft text-success-base' },
  info: { icon: Info, look: 'bg-info-soft text-info-base' },
  open: { icon: CircleHelp, look: 'bg-surface-hover text-secondary' },
  warning: { icon: TriangleAlert, look: 'bg-warning-soft text-warning-base' },
  bad: { icon: X, look: 'bg-danger-soft text-danger-base' },
};

/**
 * Tells if the panel is shown beside the pages. There is only one right panel at a time.
 *
 * @returns {boolean} True in Protect after the person has opened it.
 */
export function useIsSignaturesShown() {
  const isProtect = useWindowStore((state) => state.workspace === 'protect');
  const panel = useWindowStore((state) => state.panel);
  const isOpen = useSignaturesStore((state) => state.isOpen);
  return isProtect && isOpen && panel === null;
}

/**
 * Draws the panel. Use the document's number as the key.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @returns {import('react').JSX.Element} The panel.
 */
export function SignaturesPanel({ document }) {
  const { t } = useTranslation();
  const { id } = document;
  const [part, setPart] = useState(/** @type {(typeof PARTS)[number]} */ ('signatures'));
  return (
    <aside
      data-region
      aria-label={t('signatures.panel')}
      className="flex w-75 shrink-0 flex-col border-l border-line-divider bg-surface-panel max-compact:absolute max-compact:inset-y-0 max-compact:right-0 max-compact:z-20 max-compact:shadow-popover compact:w-85"
    >
      <Tabs
        selectedKey={part}
        onSelectionChange={(key) => setPart(PARTS.find((item) => item === key) ?? 'signatures')}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex min-h-11 items-stretch border-b border-line-divider pr-2 pl-1.5">
          <TabList aria-label={t('signatures.panel')} className="flex flex-1">
            {PARTS.map((item) => (
              <Tab
                key={item}
                id={item}
                className="focus-ring -mb-px flex cursor-default items-center border-b-2 border-transparent px-2.5 text-secondary data-hovered:text-primary data-selected:border-accent-base data-selected:font-semibold data-selected:text-primary"
              >
                {t(`signatures.part.${item}`)}
              </Tab>
            ))}
          </TabList>
          <span className="self-center">
            <IconButton
              name={t('control.close')}
              icon={X}
              onPress={() => useSignaturesStore.setState({ isOpen: false })}
            />
          </span>
        </div>
        <TabPanel id={part} className="relative min-h-0 flex-1 overflow-y-auto p-3 outline-none">
          {part === 'signatures' && <Checked id={id} />}
          {part === 'security' && (
            <div className="flex flex-col items-start gap-3">
              <div className="w-full">
                <SecuritySummary id={id} />
              </div>
              <Button onPress={() => showDialog('security')}>
                {t('signatures.changeSecurity')}
              </Button>
            </div>
          )}
          {part === 'document' && <DocumentFacts document={document} />}
        </TabPanel>
      </Tabs>
    </aside>
  );
}

/**
 * Checks the signatures and shows what came of it.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @returns {import('react').JSX.Element} The first part of the panel.
 */
function Checked({ id }) {
  const { t } = useTranslation();
  const checked = useSignaturesStore((state) => state.checked[id]);
  useEffect(() => void checkSignatures(id), [id]);
  if (checked?.state === 'failed') {
    return (
      <div className="flex flex-col items-start gap-2.5">
        <Notice
          tone="danger"
          title={t('signatures.failed')}
          text={t(`error.${checked.problem ?? 'INTERNAL'}`)}
        />
        <Button onPress={() => void checkSignatures(id)}>{t('signatures.again')}</Button>
      </div>
    );
  }
  if (!checked?.found) {
    return (
      <p role="status" className="appear-late text-secondary">
        {t('signatures.reading')}
      </p>
    );
  }
  return <Found id={id} found={checked.found} chosen={checked.chosen} />;
}

/**
 * Lists the signatures and the revisions.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Signatures} props.found What was found.
 * @param {number | null} props.chosen Which signature is open.
 * @returns {import('react').JSX.Element} The lists.
 */
function Found({ id, found, chosen }) {
  const { t } = useTranslation();
  const { signatures, revisions, hasMore } = found;
  const [version, setVersion] = useState(/** @type {Version | null} */ (null));
  const [certificateOf, setCertificateOf] = useState(/** @type {SignatureFound | null} */ (null));
  // Draws again when something is changed.
  useEditsStore((state) => state[id]?.cursor);
  if (signatures.length === 0) {
    return (
      <div role="status">
        <p className="font-semibold">{t('signatures.empty')}</p>
        <p className="text-secondary">{t('signatures.emptyText')}</p>
      </div>
    );
  }
  const last = revisions.length - 1;
  const isOlder = (/** @type {SignatureFound | undefined} */ signature) =>
    signature !== undefined && signature.revision !== null && signature.revision < last;
  const open = signatures[chosen ?? -1];
  const toCompare = isOlder(open) ? open : signatures.find(isOlder);
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        {t('signatures.count', { count: signatures.length })}
      </p>
      {hasChanges(id) && (
        <Notice tone="info" title={t('signatures.asOpened')} text={t('signatures.asOpenedText')} />
      )}
      <ul className="flex flex-col gap-2">
        {signatures.map((signature, index) => (
          <Card
            key={signature.field}
            signature={signature}
            revisions={revisions.length}
            isOpen={index === chosen}
            onToggle={() => {
              chooseSignature(id, index === chosen ? null : index);
              const { page, rect } = signature;
              const isSeen = rect[2] > rect[0] && rect[3] > rect[1];
              if (index !== chosen && page && isSeen) {
                withViewer((viewer) => viewer.showMark({ page, rect }));
              }
            }}
            onCertificate={() => setCertificateOf(signature)}
          />
        ))}
      </ul>
      {hasMore && <p className="text-secondary">{t('signatures.more')}</p>}
      {revisions.length > 0 && (
        <Revisions
          found={found}
          onView={(revision) => setVersion({ revision, compareWith: null })}
        />
      )}
      {toCompare && toCompare.revision !== null && (
        <Button
          look="primary"
          icon={Layers}
          onPress={() => setVersion({ revision: toCompare.revision ?? 0, compareWith: toCompare })}
        >
          {t('signatures.compare', { from: toCompare.revision + 1, to: last + 1 })}
        </Button>
      )}
      <p className="text-small text-secondary">{t('signatures.offline')}</p>
      {version && (
        <VersionDialog
          id={id}
          found={found}
          revision={version.revision}
          signature={version.compareWith}
          onClose={() => setVersion(null)}
        />
      )}
      {certificateOf && (
        <CertificateDialog signature={certificateOf} onClose={() => setCertificateOf(null)} />
      )}
    </div>
  );
}

/**
 * One signature. Its checks are shown while it is open.
 *
 * @param {object} props
 * @param {SignatureFound} props.signature The signature.
 * @param {number} props.revisions How many revisions there are.
 * @param {boolean} props.isOpen Whether the checks are shown.
 * @param {() => void} props.onToggle Opens or closes it.
 * @param {() => void} props.onCertificate Shows the certificate.
 * @returns {import('react').JSX.Element} The card.
 */
function Card({ signature, revisions, isOpen, onToggle, onCertificate }) {
  const { t, i18n } = useTranslation();
  const { kind, revision, reason, location, allowed, certificate } = signature;
  const checks = checksOf(signature, revisions, t, i18n.language);
  const time = writeTime(signature.time, i18n.language);
  const number = revision === null ? null : revision + 1;
  const about = [
    number === null ? t('signatures.noRevision') : t(`signatures.signed.${kind}`, { number }),
    time,
  ];
  const Arrow = isOpen ? ChevronUp : ChevronDown;
  const Sign = kind === 'time' ? Clock : Signature;
  // What is wrong can also be seen while the card is closed.
  const worst = ['bad', 'warning'].find((tone) => checks.some((check) => check.tone === tone));
  return (
    <li className="rounded-card border border-line-divider bg-surface-raised">
      <h3>
        <AriaButton
          aria-expanded={isOpen}
          onPress={onToggle}
          className="focus-ring flex w-full items-start gap-2.5 rounded-card px-3 py-2.5 text-left data-hovered:bg-surface-hover"
        >
          <Sign size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-base" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold break-words">
              <bdi>{signature.signer || t('signatures.noName')}</bdi>
            </span>
            <span className="block text-small text-secondary">
              {about.filter(Boolean).join(' · ')}
            </span>
            {!isOpen && worst && (
              <span
                className={classNames(
                  'block text-small font-semibold',
                  worst === 'bad' ? 'text-danger-base' : 'text-warning-base',
                )}
              >
                {t(`signatures.look.${worst}`)}
              </span>
            )}
          </span>
          <Arrow size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        </AriaButton>
      </h3>
      {isOpen && (
        <div className="flex flex-col gap-2.5 px-3 pb-3">
          <dl className="flex flex-col gap-2.5">
            {checks.map(({ id, tone, text }) => {
              const { icon: Icon, look } = TONES[tone];
              return (
                <div key={id} data-check={id} data-tone={tone} className="relative pl-8">
                  <dt className="font-semibold">
                    <span
                      aria-hidden="true"
                      className={classNames(
                        'absolute top-0.5 left-0 grid size-5.5 place-content-center rounded-full',
                        look,
                      )}
                    >
                      <Icon size={13} strokeWidth={2.5} />
                    </span>
                    {t(`signatures.check.${id}`)}
                  </dt>
                  <dd className="text-small break-words text-secondary">{text}</dd>
                </div>
              );
            })}
            {[
              [t('signatures.reason'), reason],
              [t('signatures.location'), location],
              [t('signatures.allows'), allowed && t(`signatures.allowed.${allowed}`)],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="ml-8">
                  <dt className="text-small text-secondary">{label}</dt>
                  <dd className="break-words">{value}</dd>
                </div>
              ))}
          </dl>
          {certificate && (
            <span className="ml-8">
              <LinkButton onPress={onCertificate}>{t('signatures.showCertificate')}</LinkButton>
            </span>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Lists the revisions of the file, the oldest first.
 *
 * @param {object} props
 * @param {Signatures} props.found What was found.
 * @param {(revision: number) => void} props.onView Shows one of them.
 * @returns {import('react').JSX.Element} The list.
 */
function Revisions({ found: { signatures, revisions }, onView }) {
  const { t, i18n } = useTranslation();
  const last = revisions.length - 1;
  return (
    <section aria-label={t('signatures.revisions')}>
      <h3 className="mb-1.5 font-semibold">{t('signatures.revisions')}</h3>
      <ol className="flex flex-col">
        {revisions.map(({ end, pages, changed, time }, index) => {
          const by = signatures.filter(({ revision }) => revision === index);
          const names = by.map(({ signer }) => signer || t('signatures.noName'));
          const number = index + 1;
          const day = writeTime(by[0]?.time || time, i18n.language, true);
          const about = [
            day,
            pages !== null && t('signatures.pages', { count: pages }),
            index > 0 && writeChanges(changed, t, i18n.language),
          ];
          return (
            <li key={end} className="relative flex gap-3 pb-3 last:pb-0">
              {index < last && (
                <span
                  aria-hidden="true"
                  className="absolute top-3 bottom-0 left-1.25 -mb-1.5 w-px bg-line-control"
                />
              )}
              <span
                aria-hidden="true"
                className={classNames(
                  'mt-1.25 size-2.75 shrink-0 rounded-full',
                  by.length > 0 ? 'bg-accent-base' : 'border-2 border-warning-base',
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">
                  {by.length > 0
                    ? t('signatures.revisionBy', {
                        number,
                        names: new Intl.ListFormat(i18n.language).format(names),
                      })
                    : t('signatures.revisionOpen', { number })}
                </p>
                <p className="text-small break-words text-secondary">
                  {about.filter(Boolean).join(' · ')}
                </p>
                {index < last && by.length > 0 && (
                  <LinkButton onPress={() => onView(index)}>
                    {t('signatures.view', { number })}
                  </LinkButton>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {signatures.some(
        ({ revision, changed }) => revision === last && changed && isUnchanged(changed),
      ) && <p className="mt-2 text-secondary">{t('signatures.nothingAfter')}</p>}
    </section>
  );
}
