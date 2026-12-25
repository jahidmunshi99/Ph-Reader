/**
 * @file The sections of the Properties panel (S17) that are closed at first: security, fonts, and what
 * is in the file. Their titles already say the most important thing.
 */
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LinkButton } from '../../components/common/Button.jsx';
import { Notice } from '../../components/common/Message.jsx';
import {
  leftPanelOf,
  showDialog,
  toggleLeftPanel,
  useWindowStore,
} from '../../stores/window-store.js';
import { contentsRows, securityRows, writeContents, writeFont } from './property-rows.js';
import { Rows, Section } from './Section.jsx';

/**
 * How a file is protected.
 *
 * @param {object} props
 * @param {import('../protect/SecurityDialog.jsx').ProtectionFound} props.security What is known.
 * @returns {import('react').JSX.Element} The section.
 */
export function Security({ security: { found, problem } }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const kind =
    found && (found.encryption === 'none' ? null : t(`protect.kind.${found.encryption}`));
  return (
    <Section
      title={t('properties.security')}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      aside={<Short text={found && (kind ?? t('properties.notEncrypted'))} problem={problem} />}
    >
      {problem && (
        <Notice tone="danger" title={t('protect.notRead')} text={t(`error.${problem}`)} />
      )}
      {found && (
        <>
          <Rows isWide rows={securityRows(t, found)} />
          <div>
            <LinkButton onPress={() => showDialog('security')}>
              {t('properties.changeSecurity')}
            </LinkButton>
          </div>
        </>
      )}
    </Section>
  );
}

/**
 * The fonts, those that the file does not carry first.
 *
 * @param {object} props
 * @param {import('./use-details.js').FontsFound} props.found What is known.
 * @returns {import('react').JSX.Element} The section.
 */
export function Fonts({ found: { fonts, problem } }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const missing = fonts?.filter(({ isEmbedded }) => !isEmbedded).length ?? 0;
  const count = fonts && (fonts.length > 0 ? String(fonts.length) : t('properties.none'));
  return (
    <Section
      title={t('properties.fonts')}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      aside={
        missing > 0 ? (
          <Warning>{t('properties.missingFonts', { all: count, count: missing })}</Warning>
        ) : (
          <Short text={count} problem={problem} />
        )
      }
    >
      {problem && (
        <Notice tone="danger" title={t('properties.noFontList')} text={t(`error.${problem}`)} />
      )}
      {fonts?.length === 0 && <p className="text-secondary">{t('properties.noFonts')}</p>}
      {fonts && fonts.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {fonts.map((font) => (
            <li
              key={`${font.name} ${font.kind} ${font.isEmbedded}`}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="break-words select-text">
                  <bdi>{font.name || t('properties.noFontName')}</bdi>
                </p>
                <p className="text-small text-secondary">{t(`properties.fontKind.${font.kind}`)}</p>
              </div>
              {font.isEmbedded ? (
                <span className="shrink-0 text-small text-secondary">{writeFont(t, font)}</span>
              ) : (
                <Warning>{writeFont(t, font)}</Warning>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/**
 * What the file has besides its pages.
 *
 * @param {object} props
 * @param {import('../../services/pdf/contents.js').Contents | 'failed' | null} props.contents What was
 *   found, or null while it is read.
 * @param {boolean | null} props.isSigned Whether it has a digital signature, or null while that is not
 *   known.
 * @returns {import('react').JSX.Element} The section.
 */
export function InThisFile({ contents, isSigned }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const found = contents === 'failed' ? null : contents;
  const showAttachments = () => {
    if (leftPanelOf(useWindowStore.getState()) !== 'document') toggleLeftPanel('document');
  };
  return (
    <Section
      title={t('properties.contents')}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      aside={
        <Short
          text={found && writeContents(t, found, isSigned)}
          problem={contents === 'failed' ? contents : null}
        />
      }
    >
      {contents === 'failed' && <p>{t('properties.noContents')}</p>}
      {found && (
        <Rows
          isWide
          rows={contentsRows(t, found, isSigned)}
          after={
            found.attachments > 0
              ? {
                  [t('properties.content.attachments')]: (
                    <LinkButton onPress={showAttachments} about={t('properties.attachments')}>
                      {t('properties.show')}
                    </LinkButton>
                  ),
                }
              : undefined
          }
        />
      )}
    </Section>
  );
}

/**
 * A few words at the right of a title.
 *
 * @param {object} props
 * @param {string | null} props.text The words, or null while nothing is known.
 * @param {string | null} props.problem Why nothing is known.
 * @returns {import('react').JSX.Element | null} The words.
 */
function Short({ text, problem }) {
  const { t } = useTranslation();
  if (problem) return <Warning>{t('properties.notRead')}</Warning>;
  return text ? <span className="text-right text-small text-secondary">{text}</span> : null;
}

/**
 * Words with a sign that something can go wrong.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children The words.
 * @returns {import('react').JSX.Element} The warning.
 */
function Warning({ children }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-small font-semibold text-warning-base">
      <TriangleAlert size={14} aria-hidden="true" />
      {children}
    </span>
  );
}
