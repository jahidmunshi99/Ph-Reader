/**
 * @file The dialog "Security properties" (S14): how the document is protected, and saving a copy with
 * another password or other permissions. The open document stays as it is.
 */
import { Check, CircleAlert, Shield, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { Checkbox } from '../../components/common/Choice.jsx';
import { Dialog } from '../../components/common/Dialog.jsx';
import { PasswordField } from '../../components/common/Field.jsx';
import { Notice } from '../../components/common/Message.jsx';
import { logProblem } from '../../services/native/log.js';
import { inspectProtection, protectDocument } from '../../services/native/protection.js';
import { addDocuments } from '../../stores/documents-store.js';
import { sourceOf, startEdits, useEditsStore } from '../../stores/edits-store.js';
import { expectPassword, passwordOf } from '../../stores/loading.js';
import { showDialog } from '../../stores/window-store.js';
import { classNames } from '../../utils/class-names.js';
import { passwordStrength } from '../../utils/password-strength.js';

/**
 * @typedef {import('../../services/native/protection.js').Protection} Protection
 * @typedef {import('../../services/native/protection.js').Permissions} Permissions
 * @typedef {'summary' | 'password' | 'permissions'} Part
 * @typedef {{ found: Protection | null, problem: string | null }} ProtectionFound The protection, or the
 *   code of the error; neither while it is read.
 */

const PARTS = /** @type {const} */ (['summary', 'password', 'permissions']);
const ALLOWED = /** @type {const} */ (['print', 'copy', 'comment', 'fill', 'change']);
const STEPS = /** @type {const} */ ([1, 2, 3, 4]);

/** @type {Permissions} */
const EVERYTHING = { print: true, copy: true, comment: true, fill: true, change: true };

/** More bytes do not count. In step with `LONGEST_PASSWORD` in `helper/protection.rs`. */
const LONGEST = 127;

const isEverything = (/** @type {Permissions} */ allowed) => ALLOWED.every((key) => allowed[key]);
const codeOf = (/** @type {unknown} */ error) =>
  /** @type {{ code?: string }} */ (error).code ?? 'INTERNAL';

/**
 * Reads how a document is protected.
 *
 * @param {number} id The document.
 * @returns {ProtectionFound} What was found.
 */
export function useProtection(id) {
  const [found, setFound] = useState(/** @type {Protection | null} */ (null));
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));
  useEffect(() => {
    let isWanted = true;
    void startEdits(id);
    inspectProtection(id, passwordOf(id)).then(
      (protection) => {
        if (!isWanted) return;
        setFound(protection);
        if (!protection) setProblem('PDF_NOT_EDITABLE');
      },
      (error) => {
        if (isWanted) setProblem(codeOf(error));
        void logProblem('protection', error);
      },
    );
    return () => {
      isWanted = false;
    };
  }, [id]);
  return { found, problem };
}

/**
 * Reads the protection and draws the dialog.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @param {Part} props.first The part to begin with.
 * @returns {import('react').JSX.Element} The dialog.
 */
export function SecurityDialog({ document, first }) {
  const { t } = useTranslation();
  const { id } = document;
  const { found, problem } = useProtection(id);
  if (found) return <Properties document={document} first={first} found={found} />;
  return (
    <Dialog
      isOpen
      onClose={() => showDialog(null)}
      title={t('protect.title')}
      icon={Shield}
      width="medium"
      actions={<Button onPress={() => showDialog(null)}>{t('control.close')}</Button>}
    >
      {problem ? (
        <Notice tone="danger" title={t('protect.notRead')} text={t(`error.${problem}`)} />
      ) : (
        <p role="status" className="appear-late text-secondary">
          {t('protect.reading')}
        </p>
      )}
    </Dialog>
  );
}

/**
 * Draws the dialog for a known protection.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document A ready document.
 * @param {Part} props.first The part to begin with.
 * @param {Protection} props.found How it is protected.
 * @returns {import('react').JSX.Element} The dialog.
 */
function Properties({ document, first, found }) {
  const { t } = useTranslation();
  const { id, name } = document;
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const [part, setPart] = useState(first);
  // The password for the permissions, when it was typed here and fits.
  const [unlockedWith, setUnlockedWith] = useState(/** @type {string | null} */ (null));
  const [needsPassword, setNeedsPassword] = useState(found.needsPassword || first === 'password');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [allowed, setAllowed] = useState(found.permissions);
  const [ownerPassword, setOwnerPassword] = useState('');
  const [isWriting, setIsWriting] = useState(false);
  const [problem, setProblem] = useState(/** @type {string | null} */ (null));

  const mayChange = found.mayChange || unlockedWith !== null;
  const given = passwordOf(id);
  // What is known of the passwords that the document has now.
  const oldPassword = found.needsPassword && !found.isOwner ? given : null;
  const oldOwner = unlockedWith ?? (found.isOwner ? given : null);
  // Programs compare passwords in this form, so that two ways of typing one letter are the same.
  const newPassword = needsPassword ? password.normalize('NFKC') || oldPassword : null;
  const isLimited = !isEverything(allowed);
  const newOwner = isLimited ? ownerPassword.normalize('NFKC') || oldOwner : null;

  const isTooLong = (/** @type {string} */ text) =>
    new TextEncoder().encode(text.normalize('NFKC')).length > LONGEST;
  const isMismatch = needsPassword && password !== repeated;
  const isSame =
    ['none', 'aes256'].includes(found.encryption) &&
    needsPassword === found.needsPassword &&
    (!needsPassword || (newPassword === oldPassword && password === '')) &&
    ALLOWED.every((key) => allowed[key] === found.permissions[key]) &&
    (!isLimited || ownerPassword === '');
  const reason = isSame
    ? t('protect.reason.same')
    : needsPassword && !newPassword
      ? t('protect.reason.password')
      : isMismatch
        ? t('protect.reason.mismatch')
        : isTooLong(password) || isTooLong(ownerPassword)
          ? t('protect.reason.tooLong')
          : isLimited && !newOwner
            ? t('protect.reason.owner')
            : isLimited && newOwner === newPassword
              ? t('protect.reason.ownerSame')
              : undefined;

  const isProtected = needsPassword || isLimited;
  const file = t(isProtected ? 'protect.fileProtected' : 'protect.fileFree', {
    name: name.replace(/\.pdf$/i, ''),
  });
  const close = () => {
    if (!isWriting) showDialog(null);
  };
  const save = async () => {
    setIsWriting(true);
    setProblem(null);
    try {
      const source = { ...(await sourceOf(id)), password: unlockedWith ?? given };
      const wanted = { password: newPassword, permissions: allowed, ownerPassword: newOwner };
      const opened = await protectDocument(source, wanted, file);
      const made = opened.documents[0];
      if (made) {
        if (newPassword) expectPassword(made.id, newPassword);
        showDialog(null);
        addDocuments(opened);
        return;
      }
    } catch (error) {
      setProblem(codeOf(error));
      void logProblem('protect', error);
    }
    setIsWriting(false);
  };

  return (
    <Dialog
      isOpen
      onClose={close}
      title={t('protect.title')}
      icon={Shield}
      width="medium"
      actions={
        part === 'summary' || !mayChange ? (
          <Button onPress={close}>{t('control.close')}</Button>
        ) : (
          <>
            <p role="status" className="mr-auto self-center text-secondary">
              {isWriting && t('protect.writing')}
            </p>
            {!isWriting && (
              <>
                <Button onPress={close}>{t('control.cancel')}</Button>
                <Button look="primary" onPress={() => void save()} unavailableReason={reason}>
                  {t(isProtected ? 'protect.saveProtected' : 'protect.saveFree')}
                </Button>
              </>
            )}
          </>
        )
      }
    >
      <Tabs
        selectedKey={part}
        onSelectionChange={(key) => setPart(PARTS.find((item) => item === key) ?? 'summary')}
        className="-mt-2"
      >
        <TabList
          aria-label={t('protect.title')}
          className="flex gap-x-1 border-b border-line-divider"
        >
          {PARTS.map((item) => (
            <Tab
              key={item}
              id={item}
              className="focus-ring -mb-px cursor-default border-b-2 border-transparent px-3 py-2 text-secondary data-hovered:text-primary data-selected:border-accent-base data-selected:font-semibold data-selected:text-accent-base"
            >
              {t(`protect.part.${item}`)}
            </Tab>
          ))}
        </TabList>
        <TabPanel id={part} className="flex min-h-64 flex-col gap-3 pt-3.5 outline-none">
          {part === 'summary' && <Summary found={found} isSigned={isSigned} />}
          {part !== 'summary' && !mayChange && (
            <Locked id={id} encryption={found.encryption} onUnlock={setUnlockedWith} />
          )}
          {part === 'password' && mayChange && (
            <>
              <Checkbox isChecked={needsPassword} onChange={setNeedsPassword}>
                {t('protect.needsPassword')}
              </Checkbox>
              {needsPassword && (
                <div className="grid grid-cols-2 gap-4">
                  <PasswordField
                    label={t('protect.newPassword')}
                    value={password}
                    onChange={setPassword}
                    help={oldPassword ? t('protect.keepsPassword') : undefined}
                  >
                    {password && <Strength password={password} />}
                  </PasswordField>
                  <PasswordField
                    label={t('protect.repeat')}
                    value={repeated}
                    onChange={setRepeated}
                    hasFocus={false}
                  >
                    {repeated && <Match isMatch={!isMismatch} />}
                  </PasswordField>
                </div>
              )}
              <p>
                <span className="block text-small text-secondary">{t('protect.encryption')}</span>
                {t(isProtected ? 'protect.aes256' : 'protect.kind.none')}
              </p>
              <div>
                <Checkbox
                  isChecked={isLimited}
                  onChange={(isOn) => {
                    setAllowed(isOn ? { ...EVERYTHING, print: false, change: false } : EVERYTHING);
                    if (isOn) setPart('permissions');
                  }}
                >
                  {t('protect.limit')}
                </Checkbox>
                <p className="ml-6 text-small text-secondary">{t('protect.onlyRequests')}</p>
              </div>
            </>
          )}
          {part === 'permissions' && mayChange && (
            <>
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1.5 font-semibold">{t('protect.allow')}</legend>
                {ALLOWED.map((key) => (
                  <Checkbox
                    key={key}
                    isChecked={allowed[key]}
                    onChange={(isOn) =>
                      setAllowed((now) => {
                        const next = { ...now, [key]: isOn };
                        // Who may comment may always fill in forms.
                        if (key === 'comment' && isOn) next.fill = true;
                        if (key === 'fill' && !isOn) next.comment = false;
                        return next;
                      })
                    }
                  >
                    {t(`protect.permission.${key}`)}
                  </Checkbox>
                ))}
              </fieldset>
              {isLimited && (
                <PasswordField
                  label={t('protect.ownerPassword')}
                  value={ownerPassword}
                  onChange={setOwnerPassword}
                  hasFocus={false}
                  help={t(oldOwner ? 'protect.keepsPassword' : 'protect.ownerHelp')}
                />
              )}
              <p className="text-small text-secondary">{t('protect.onlyRequests')}</p>
            </>
          )}
          {part !== 'summary' && mayChange && (
            <Notice
              tone={isProtected ? 'info' : 'warning'}
              title={t(isProtected ? 'protect.newFile' : 'protect.newFreeFile')}
              text={`${t('protect.stays', { file })} ${t(isProtected ? 'protect.forgotten' : 'protect.free')}`}
            />
          )}
          {part !== 'summary' && mayChange && isSigned && (
            <p className="flex items-center gap-1.5 text-small font-semibold text-warning-base">
              <TriangleAlert size={14} aria-hidden="true" className="shrink-0" />
              {t('protect.signed')}
            </p>
          )}
        </TabPanel>
      </Tabs>
      <div role="alert" className="mt-3 empty:hidden">
        {problem && (
          <Notice tone="danger" title={t('protect.failed')} text={t(`error.${problem}`)} />
        )}
      </div>
    </Dialog>
  );
}

/**
 * Reads how a document is protected and lists it, without a dialog.
 *
 * @param {object} props
 * @param {number} props.id The document. Use it as the key.
 * @returns {import('react').JSX.Element} The list.
 */
export function SecuritySummary({ id }) {
  const { t } = useTranslation();
  const isSigned = useEditsStore((state) => state[id]?.isSigned);
  const { found, problem } = useProtection(id);
  if (found) return <Summary found={found} isSigned={isSigned} />;
  if (problem) {
    return <Notice tone="danger" title={t('protect.notRead')} text={t(`error.${problem}`)} />;
  }
  return (
    <p role="status" className="appear-late text-secondary">
      {t('protect.reading')}
    </p>
  );
}

/**
 * Lists how the document is protected now.
 *
 * @param {object} props
 * @param {Protection} props.found How it is protected.
 * @param {boolean | undefined} props.isSigned Whether it has a digital signature.
 * @returns {import('react').JSX.Element} The list.
 */
function Summary({ found, isSigned }) {
  const { t } = useTranslation();
  const yesNo = (/** @type {boolean} */ isYes) => t(isYes ? 'protect.yes' : 'protect.no');
  const rows = [
    [t('protect.opensWith'), yesNo(found.needsPassword)],
    [t('protect.encryption'), t(`protect.kind.${found.encryption}`)],
    ...ALLOWED.map((key) => [
      t(`protect.permission.${key}`),
      t(found.permissions[key] ? 'protect.allowed' : 'protect.notAllowed'),
    ]),
    [t('protect.hasSignature'), yesNo(Boolean(isSigned))],
  ];
  return (
    <>
      <dl className="divide-y divide-line-divider">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-1.5">
            <dt className="text-secondary">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {found.encryption === 'rc4' && (
        <Notice tone="warning" title={t('protect.old')} text={t('protect.oldText')} />
      )}
    </>
  );
}

/**
 * Asks for the password for the permissions, which who only opened the file does not have.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {Protection['encryption']} props.encryption How it is encrypted.
 * @param {(password: string) => void} props.onUnlock Called with the password when it fits.
 * @returns {import('react').JSX.Element} The question.
 */
function Locked({ id, encryption, onUnlock }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const unlock = async () => {
    if (!password) return;
    try {
      const protection = await inspectProtection(id, password);
      if (protection?.mayChange) onUnlock(password);
      else {
        setPassword('');
        // In old files it cannot be told from the password for opening.
        const isOld = protection !== null && encryption !== 'aes256';
        setError(t(isOld ? 'protect.cannotTell' : 'protect.wrongOwner'));
      }
    } catch (cause) {
      setError(t(`error.${codeOf(cause)}`));
      void logProblem('protection', cause);
    }
  };
  return (
    <>
      <Notice tone="info" title={t('protect.locked')} text={t('protect.lockedText')} />
      <div className="flex max-w-80 flex-col gap-3">
        <PasswordField
          label={t('protect.ownerPassword')}
          value={password}
          onChange={setPassword}
          onEnter={() => void unlock()}
          error={!password && error ? error : undefined}
        />
        <Button className="self-start" onPress={() => void unlock()}>
          {t('protect.unlock')}
        </Button>
      </div>
    </>
  );
}

/**
 * Shows how hard a password is to guess, in words and with bars.
 *
 * @param {object} props
 * @param {string} props.password The password.
 * @returns {import('react').JSX.Element} The hint.
 */
function Strength({ password }) {
  const { t } = useTranslation();
  const strength = passwordStrength(password);
  const tone =
    strength >= 3
      ? { bar: 'bg-success-base', words: 'text-success-base' }
      : { bar: 'bg-warning-base', words: 'text-warning-base' };
  return (
    <>
      <span aria-hidden="true" className="mt-1 flex gap-1">
        {STEPS.map((step) => (
          <span
            key={step}
            className={classNames(
              'h-1 flex-1 rounded-full',
              step <= strength ? tone.bar : 'bg-line-divider',
            )}
          />
        ))}
      </span>
      <span role="status" className={classNames('text-small font-semibold', tone.words)}>
        {t(`protect.strength.${strength}`)}
      </span>
    </>
  );
}

/**
 * Says whether both passwords are the same.
 *
 * @param {object} props
 * @param {boolean} props.isMatch Whether they are.
 * @returns {import('react').JSX.Element} The words.
 */
function Match({ isMatch }) {
  const { t } = useTranslation();
  const Sign = isMatch ? Check : CircleAlert;
  return (
    <span
      role="status"
      className={classNames(
        'flex items-center gap-1.5 text-small font-semibold',
        isMatch ? 'text-success-base' : 'text-danger-base',
      )}
    >
      <Sign size={14} aria-hidden="true" />
      {t(isMatch ? 'protect.match' : 'protect.noMatch')}
    </span>
  );
}
