/**
 * @file What the main window shows: the active tab and workspace, the right panel and the dialogs.
 * Nothing here is saved.
 */
import { create } from 'zustand';

/**
 * @typedef {import('../app/workspaces.js').WorkspaceId} WorkspaceId
 *
 * @typedef {'navigator' | 'document' | null} LeftPanel
 *
 * @typedef {'exportImages' | 'exportText' | 'exportPictures' | 'exportComments' | 'imagesToPdf' | 'textToPdf' | 'officeToPdf' | 'makeSmaller' | 'exportProgress'} ConvertDialog
 *   A dialog of `features/convert`.
 *
 * @typedef {object} WindowState
 * @property {'workspace' | 'tools' | 'settings'} tab The active tab. For documents see
 *   `documents-store.js`; they are shown in the workspaces.
 * @property {boolean} isSettingsOpen Whether the Settings tab exists.
 * @property {import('../features/settings/sections.js').SectionId | 'search' | null} settingsTarget
 *   Where Settings should go next; the page sets it back to null.
 * @property {import('../features/settings/sections.js').SectionId} settingsSection The section that
 *   Settings shows, also after another tab was used.
 * @property {WorkspaceId} workspace The workspace, also while Tools or Settings is shown.
 * @property {boolean} isForms Whether Read shows the tools for filling in a form.
 * @property {'jobs' | 'search' | 'properties' | null} panel The one right panel.
 * @property {boolean} isLeftSideOpen Whether the left side of a document is shown at all.
 * @property {LeftPanel} leftPanel What is open there.
 * @property {LeftPanel} organizePanel The same for Organize, which begins with its pages.
 * @property {boolean} isRightSideOpen Whether the list of tools beside a document is shown.
 * @property {'palette' | 'help' | 'about' | 'print' | 'licences' | 'sourceCode' | 'reportProblem' | 'question' | 'sourcePages' | 'combine' | 'split' | 'setPassword' | 'security' | 'redact' | 'redactReport' | 'clearForm' | 'visualSignature' | 'recognise' | 'updates' | ConvertDialog | null} dialog
 *   The one open dialog. For the question see `saving.js`.
 */

/** There is enough space for the navigator, the pages and the list of tools. */
const WIDE = '(width >= 90rem)';

/** @type {WindowState} */
export const INITIAL_WINDOW = {
  tab: 'workspace',
  isSettingsOpen: false,
  settingsTarget: null,
  settingsSection: 'general',
  workspace: 'home',
  isForms: false,
  panel: null,
  isLeftSideOpen: true,
  leftPanel: globalThis.matchMedia?.(WIDE).matches ? 'navigator' : null,
  organizePanel: 'navigator',
  isRightSideOpen: true,
  dialog: null,
};

export const useWindowStore = create(() => INITIAL_WINDOW);

const { setState: set } = useWindowStore;

/**
 * Opens a workspace. Documents, zoom and page stay as they are.
 *
 * @param {WorkspaceId} workspace Which one.
 */
export function openWorkspace(workspace) {
  set({ tab: 'workspace', workspace, isForms: false });
}

/** Opens the tools for filling in a form, which are a part of Read. */
export function openForms() {
  set({ tab: 'workspace', workspace: 'read', isForms: true });
}

/** Opens the page with all tools. */
export function openTools() {
  set({ tab: 'tools' });
}

/**
 * Opens the Settings tab, or goes to it.
 *
 * @param {WindowState['settingsTarget']} [target] A section, or the search field.
 */
export function openSettings(target = null) {
  set({ tab: 'settings', isSettingsOpen: true, settingsTarget: target });
}

/** Closes the Settings tab and goes back to the workspace. */
export function closeSettings() {
  set({ tab: 'workspace', isSettingsOpen: false });
}

/**
 * Shows a right panel in place of the one that was there, or closes it when it is already shown.
 *
 * @param {NonNullable<WindowState['panel']>} panel Which one.
 */
export function togglePanel(panel) {
  set((state) => ({ panel: state.panel === panel ? null : panel }));
}

/**
 * Shows a right panel in place of the one that was there.
 *
 * @param {WindowState['panel']} panel Which one, or null for none.
 */
export function openPanel(panel) {
  set({ panel });
}

/**
 * Tells what is open on the left side of a document.
 *
 * @param {WindowState} state The window.
 * @returns {LeftPanel} The panel, or null when there is none or the side is hidden.
 */
export function leftPanelOf(state) {
  if (!state.isLeftSideOpen) return null;
  return state.workspace === 'organize' ? state.organizePanel : state.leftPanel;
}

/**
 * Opens a panel on the left side, or closes it when it is shown. A hidden side comes back.
 *
 * @param {NonNullable<LeftPanel>} panel Which one.
 */
export function toggleLeftPanel(panel) {
  set((state) => {
    const next = leftPanelOf(state) === panel ? null : panel;
    const key = state.workspace === 'organize' ? 'organizePanel' : 'leftPanel';
    return { isLeftSideOpen: true, [key]: next };
  });
}

/**
 * Hides one side of the document, or shows it as it was.
 *
 * @param {'isLeftSideOpen' | 'isRightSideOpen'} side Which one.
 */
export function toggleSide(side) {
  set((state) => ({ [side]: !state[side] }));
}

/**
 * Opens a dialog, or closes the open one.
 *
 * @param {WindowState['dialog']} dialog Which one, or null to close.
 */
export function showDialog(dialog) {
  set({ dialog });
}
