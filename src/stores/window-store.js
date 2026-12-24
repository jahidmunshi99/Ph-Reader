/**
 * @file What the main window shows: the active tab and workspace, the right panel and the dialogs.
 * Nothing here is saved.
 */
import { create } from 'zustand';

/**
 * @typedef {import('../app/workspaces.js').WorkspaceId} WorkspaceId
 *
 * @typedef {object} WindowState
 * @property {'workspace' | 'tools' | 'settings'} tab The active tab. For documents see
 *   `documents-store.js`; they are shown in the workspaces.
 * @property {boolean} isSettingsOpen Whether the Settings tab exists.
 * @property {import('../features/settings/sections.js').SectionId | 'search' | null} settingsTarget
 *   Where Settings should go next; the page sets it back to null.
 * @property {WorkspaceId} workspace The workspace, also while Tools or Settings is shown.
 * @property {'jobs' | 'document' | 'search' | null} panel The one right panel.
 * @property {'palette' | 'about' | 'print' | 'licences' | 'sourceCode' | 'reportProblem' | 'question' | 'sourcePages' | 'combine' | 'split' | null} dialog
 *   The one open dialog. For the question see `saving.js`.
 */

/** @type {WindowState} */
export const INITIAL_WINDOW = {
  tab: 'workspace',
  isSettingsOpen: false,
  settingsTarget: null,
  workspace: 'home',
  panel: null,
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
  set({ tab: 'workspace', workspace });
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
 * Opens a dialog, or closes the open one.
 *
 * @param {WindowState['dialog']} dialog Which one, or null to close.
 */
export function showDialog(dialog) {
  set({ dialog });
}
