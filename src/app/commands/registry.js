/**
 * @file Every command of the app in one list. The menus, the command palette and the shortcuts all
 * read it, so a command has the same name everywhere. The names are in `locales/en/commands.json`.
 *
 * A command without `run` is part of the approved design but not built yet. It is shown as
 * unavailable with that reason, never as a button that does nothing.
 */
import { addImage, startObjectTool } from '../../features/edit/edit-actions.js';
import { changesToClear, placedFields, saveFilled } from '../../features/forms/form-actions.js';
import {
  askForSource,
  deletePages,
  duplicatePages,
  extractPages,
  insertBlank,
  movePages,
  orderOf,
  pagesInUse,
  rotatePages,
} from '../../features/organize/organize-actions.js';
import { removeStamp, startCrop, startStamp } from '../../features/organize/organize-tools.js';
import {
  marksInPlace,
  searchToMark,
  startRedactTool,
} from '../../features/protect/redact-actions.js';
import { startTool } from '../../features/review/review-actions.js';
import { askToRecognise } from '../../features/recognise/recognise-actions.js';
import { shownDocument, withViewer } from '../../features/reader/reader-actions.js';
import {
  openFiles,
  setQuickJump,
  setTool,
  toggleFocusColumn,
  useDocumentsStore,
} from '../../stores/documents-store.js';
import { canStar, isStarred, toggleStar } from '../../stores/recent-store.js';
import { isExporting } from '../../stores/export-store.js';
import { isRecognising } from '../../stores/recognise-store.js';
import { useRedactStore } from '../../stores/redact-store.js';
import { askForSearch, moveToMatch } from '../../stores/search-store.js';
import { canStep, hasChanges, step, useEditsStore } from '../../stores/edits-store.js';
import { useFormStore } from '../../stores/form-store.js';
import { useOrganizeStore } from '../../stores/organize-store.js';
import { toggleSignatures, useSignaturesStore } from '../../stores/signatures-store.js';
import { useReviewStore } from '../../stores/review-store.js';
import { closeCurrentTab, saveChanges, saveCopy } from '../../stores/saving.js';
import { currentTab, hasTabs, moveToTab } from '../../stores/tabs.js';
import {
  openForms,
  openPanel,
  openSettings,
  openTools,
  leftPanelOf,
  openWorkspace,
  showDialog,
  toggleLeftPanel,
  togglePanel,
  toggleSide,
  useWindowStore,
} from '../../stores/window-store.js';
import { openUpdates, useUpdatesStore, waitingVersion } from '../../stores/updates-store.js';
import { controlWindow } from '../../services/native/window.js';
import { WORKSPACES } from '../workspaces.js';

/**
 * @typedef {import('./shortcuts.js').Os} Os
 * @typedef {import('../workspaces.js').WorkspaceId} WorkspaceId
 *
 * @typedef {object} Command
 * @property {string} id Stable id, also the key of its name.
 * @property {string} [shortcut] Keys, for example `Mod+K`.
 * @property {string} [macShortcut] Keys on macOS when they differ.
 * @property {WorkspaceId} [workspace] The workspace it belongs to; none for the whole app.
 * @property {() => unknown} run What it does.
 * @property {() => string | null} [unavailable] Key of the reason in `commands:reason`, or null.
 * @property {() => { key: string, version: string } | null} [news] Another name while there is news,
 *   as a key of `commands:news`. It is marked in the menu.
 * @property {() => boolean} [isCurrent] True when it is the chosen one of a group.
 *
 * @typedef {'file' | 'edit' | 'view' | 'comment' | 'pages' | 'forms' | 'protect' | 'tools' | 'window' | 'help'} MenuId
 */

/**
 * Makes a command for the document on the screen.
 *
 * @param {Omit<Command, 'unavailable' | 'workspace' | 'isCurrent'>} command The command.
 * @param {(document: import('../../stores/documents-store.js').OpenDocument) => boolean} [isCurrent]
 *   Tells if it is the chosen one of a group.
 * @returns {Command} The command, which needs a document.
 */
function forDocument(command, isCurrent) {
  return {
    ...command,
    workspace: 'read',
    unavailable: () => (shownDocument() ? null : 'noDocument'),
    isCurrent:
      isCurrent &&
      (() => {
        const document = shownDocument();
        return document !== null && isCurrent(document);
      }),
  };
}

/**
 * Makes the command for one way of placing the pages.
 *
 * @param {string} id Its id.
 * @param {import('../../services/pdf/view.js').Layout} layout The way.
 * @returns {Command} The command.
 */
function layoutCommand(id, layout) {
  return forDocument(
    { id, run: () => withViewer((viewer) => viewer.setLayout(layout)) },
    (document) => document.view.layout === layout,
  );
}

/**
 * Makes the command for one zoom.
 *
 * @param {string} id Its id.
 * @param {import('../../services/pdf/view.js').Zoom} zoom The zoom.
 * @returns {Command} The command.
 */
function zoomCommand(id, zoom) {
  return forDocument(
    { id, run: () => withViewer((viewer) => viewer.setZoom(zoom)) },
    (document) => document.view.zoom === zoom,
  );
}

/**
 * Makes the command for what dragging on a page does.
 *
 * @param {string} id Its id.
 * @param {'select' | 'hand'} tool The tool.
 * @returns {Command} The command.
 */
function toolCommand(id, tool) {
  return forDocument(
    { id, run: () => setTool(tool) },
    () => useDocumentsStore.getState().tool === tool,
  );
}

/**
 * Makes the command that takes a tool for marks.
 *
 * @param {Pick<Command, 'id' | 'shortcut'>} command The command.
 * @param {import('../../stores/review-store.js').Tool} tool The tool.
 * @returns {Command} The command.
 */
function markCommand(command, tool) {
  return {
    ...command,
    workspace: 'review',
    run: () => startTool(tool),
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      return document.mayComment ? null : 'commentsForbidden';
    },
    isCurrent: () =>
      useWindowStore.getState().workspace === 'review' && useReviewStore.getState().tool === tool,
  };
}

/**
 * Makes the command that puts something new on a page.
 *
 * @param {string} id Its id.
 * @param {() => unknown} run What it does.
 * @param {import('../../stores/review-store.js').Tool} [tool] The tool that it takes.
 * @returns {Command} The command.
 */
function objectCommand(id, run, tool) {
  return {
    id,
    workspace: 'edit',
    run,
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      return document.mayEdit ? null : 'changesForbidden';
    },
    isCurrent:
      tool &&
      (() =>
        useWindowStore.getState().workspace === 'edit' && useReviewStore.getState().tool === tool),
  };
}

/**
 * Makes the command that changes the chosen pages.
 *
 * @param {string} id Its id.
 * @param {() => unknown} run What it does.
 * @param {(count: number, all: number) => string | null} [check] Gives the reason why it cannot be used
 *   for so many of all pages.
 * @returns {Command} The command.
 */
function pagesCommand(id, run, check) {
  return {
    id,
    workspace: 'organize',
    run,
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      if (!document.mayOrganize) return 'changesForbidden';
      const { pages } = pagesInUse(document);
      return check?.(pages.length, orderOf(document).length) ?? null;
    },
  };
}

/**
 * Makes a command for a header and footer, page numbers or a watermark.
 *
 * @param {string} id Its id.
 * @param {import('../../services/stamps/settings.js').StampKind} kind Which one.
 * @param {(kind: import('../../services/stamps/settings.js').StampKind) => unknown} run What it does.
 * @param {boolean} [needsOne] Whether the document must have one already.
 * @returns {Command} The command.
 */
function stampCommand(id, kind, run, needsOne = false) {
  return {
    id,
    workspace: 'organize',
    run: () => run(kind),
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      if (!document.mayEdit) return 'changesForbidden';
      const isThere = useEditsStore.getState()[document.id]?.now.stamps[kind];
      return needsOne && !isThere ? 'notAdded' : null;
    },
  };
}

/**
 * Makes the command that takes pages out of the document into new files.
 *
 * @param {string} id Its id.
 * @param {() => unknown} run What it does.
 * @param {(pageCount: number) => string | null} [check] Gives the reason why it cannot be used.
 * @returns {Command} The command.
 */
function newFilesCommand(id, run, check) {
  return {
    id,
    workspace: 'organize',
    run,
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      if (!document.mayExtract) return 'copyForbidden';
      if (useOrganizeStore.getState().isMaking) return 'busy';
      return check?.(document.pageCount) ?? null;
    },
  };
}

/**
 * Makes the command that writes parts of the document into other files, or a smaller copy.
 *
 * @param {'exportImages' | 'exportText' | 'exportPictures' | 'makeSmaller'} id Its id, which is also
 *   that of its dialog.
 * @returns {Command} The command.
 */
function exportCommand(id) {
  const isLong = id === 'exportImages' || id === 'exportPictures';
  return {
    id,
    workspace: 'process',
    run: () => showDialog(id),
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      if (id !== 'makeSmaller' && !document.mayExtract) return 'exportForbidden';
      return isLong && isExporting() ? 'exporting' : null;
    },
  };
}

/**
 * Makes a command for redaction.
 *
 * @param {string} id Its id.
 * @param {() => unknown} run What it does.
 * @param {'text' | 'area'} [tool] The tool that it takes.
 * @returns {Command} The command.
 */
function redactCommand(id, run, tool) {
  return {
    id,
    workspace: 'protect',
    run,
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      if (!document.mayEdit) return 'changesForbidden';
      return id === 'redactApply' && marksInPlace(document.id).length === 0 ? 'noMarks' : null;
    },
    isCurrent: tool && (() => useRedactStore.getState().tool === tool),
  };
}

/**
 * Makes a command for the form that is being filled in.
 *
 * @param {string} id Its id.
 * @param {() => unknown} run What it does.
 * @param {object} [more]
 * @param {(id: number) => string | null} [more.check] Gives the reason why it cannot be used.
 * @param {() => boolean} [more.isCurrent] Tells if it is on.
 * @returns {Command} The command.
 */
function formCommand(id, run, { check, isCurrent } = {}) {
  return {
    id,
    workspace: 'read',
    run,
    unavailable: () => {
      const document = shownDocument();
      if (!document) return 'noDocument';
      if (!useWindowStore.getState().isForms) return 'notInForms';
      if (placedFields(document.id).length === 0) return 'noFields';
      if (!document.mayFill) return 'fillingForbidden';
      return check?.(document.id) ?? null;
    },
    isCurrent,
  };
}

/**
 * Makes a command that opens a dialog of Protect.
 *
 * @param {string} id Its id.
 * @param {'setPassword' | 'security' | 'visualSignature'} dialog Which one.
 * @returns {Command} The command.
 */
function protectCommand(id, dialog) {
  return {
    id,
    workspace: 'protect',
    run: () => showDialog(dialog),
    unavailable: () => (shownDocument() ? null : 'noDocument'),
  };
}

/**
 * Makes the command for undo or redo.
 *
 * @param {Pick<Command, 'id' | 'shortcut' | 'macShortcut'>} command The command.
 * @param {1 | -1} direction 1 for redo, -1 for undo.
 * @param {string} reason Key of the reason when there is nothing to do.
 * @returns {Command} The command.
 */
function stepCommand(command, direction, reason) {
  return {
    ...command,
    run: () => {
      const document = shownDocument();
      if (document) step(document.id, direction);
    },
    unavailable: () => (canStep(shownDocument()?.id, direction) ? null : reason),
  };
}

/**
 * Does something with the document on the screen.
 *
 * @param {(id: number) => unknown} action What to do.
 */
function withDocument(action) {
  const document = shownDocument();
  if (document) void action(document.id);
}

/**
 * Makes the command that marks the document with a star.
 *
 * @returns {Command} The command, which needs a document that is on the list of recent files.
 */
function starCommand() {
  const command = forDocument(
    {
      id: 'star',
      run: () => {
        const document = shownDocument();
        if (document) void toggleStar(document);
      },
    },
    ({ id }) => isStarred(id),
  );
  const { unavailable } = command;
  return {
    ...command,
    unavailable: () => {
      const document = shownDocument();
      return document && !canStar(document.id) ? 'notRemembered' : (unavailable?.() ?? null);
    },
  };
}

/** Shows the search panel and goes to its field. */
function openSearch() {
  openPanel('search');
  askForSearch();
}

/**
 * Goes to another match, or to the search field when the panel is closed.
 *
 * @param {1 | -1} step The direction.
 */
function findAgain(step) {
  if (useWindowStore.getState().panel === 'search') moveToMatch(step);
  else openSearch();
}

/** @type {{ id: MenuId, groups: Command[][] }[]} */
export const MENUS = [
  {
    id: 'file',
    groups: [
      [{ id: 'open', shortcut: 'Mod+O', run: openFiles }],
      [
        {
          id: 'save',
          shortcut: 'Mod+S',
          run: () => withDocument(saveChanges),
          unavailable: () => {
            const document = shownDocument();
            return document && hasChanges(document.id) ? null : 'nothingToSave';
          },
        },
        {
          id: 'saveCopy',
          shortcut: 'Mod+Shift+S',
          run: () => withDocument(saveCopy),
          unavailable: () => (shownDocument() ? null : 'noDocument'),
        },
      ],
      [exportCommand('exportImages'), exportCommand('exportText'), exportCommand('exportPictures')],
      [
        starCommand(),
        forDocument({ id: 'print', shortcut: 'Mod+P', run: () => showDialog('print') }),
        forDocument(
          { id: 'properties', shortcut: 'Mod+D', run: () => togglePanel('properties') },
          () => useWindowStore.getState().panel === 'properties',
        ),
      ],
      [
        {
          id: 'closeTab',
          shortcut: 'Mod+W',
          run: closeCurrentTab,
          unavailable: () => (currentTab() === null ? 'noTabHere' : null),
        },
        {
          id: 'settings',
          shortcut: 'Mod+,',
          // Its button in the tab bar carries the mark of a new version.
          run: () => {
            const isNews = waitingVersion() !== null && !useWindowStore.getState().isSettingsOpen;
            openSettings(isNews ? 'updates' : null);
          },
        },
      ],
      [{ id: 'exit', run: () => controlWindow('close') }],
    ],
  },
  {
    id: 'edit',
    groups: [
      [
        stepCommand({ id: 'undo', shortcut: 'Mod+Z' }, -1, 'nothingToUndo'),
        stepCommand(
          { id: 'redo', shortcut: 'Mod+Y', macShortcut: 'Mod+Shift+Z' },
          1,
          'nothingToRedo',
        ),
      ],
      [
        objectCommand('editText', () => startObjectTool('textBox'), 'textBox'),
        objectCommand('editImages', addImage),
        objectCommand('cover', () => startObjectTool('cover'), 'cover'),
      ],
      [
        {
          // In Settings this goes to its own search field.
          id: 'find',
          shortcut: 'Mod+F',
          workspace: 'read',
          run: () => {
            if (useWindowStore.getState().tab === 'settings') openSettings('search');
            else openSearch();
          },
          unavailable: () =>
            useWindowStore.getState().tab === 'settings' || shownDocument() ? null : 'noDocument',
        },
        forDocument({ id: 'findNext', shortcut: 'F3', run: () => findAgain(1) }),
        forDocument({ id: 'findPrevious', shortcut: 'Shift+F3', run: () => findAgain(-1) }),
      ],
    ],
  },
  {
    id: 'view',
    groups: [
      WORKSPACES.map(({ id }, index) => ({
        id: `workspace.${id}`,
        shortcut: `Mod+${index + 1}`,
        run: () => openWorkspace(id),
        isCurrent: () => {
          const { tab, workspace, isForms } = useWindowStore.getState();
          return tab === 'workspace' && workspace === id && !isForms;
        },
      })),
      [
        forDocument({
          id: 'zoomIn',
          shortcut: 'Mod++',
          run: () => withViewer((viewer) => viewer.zoomIn()),
        }),
        forDocument({
          id: 'zoomOut',
          shortcut: 'Mod+-',
          run: () => withViewer((viewer) => viewer.zoomOut()),
        }),
        zoomCommand('actualSize', 1),
        zoomCommand('fitWidth', 'page-width'),
        zoomCommand('fitPage', 'page-fit'),
      ],
      [
        layoutCommand('singlePage', 'single'),
        layoutCommand('continuous', 'continuous'),
        layoutCommand('twoPages', 'two'),
        forDocument({
          id: 'rotateView',
          run: () => withViewer((viewer) => viewer.rotate()),
        }),
      ],
      [
        forDocument({ id: 'goToPage', shortcut: 'Mod+G', run: () => setQuickJump(true) }),
        forDocument({
          id: 'previousPage',
          run: () => withViewer((viewer) => viewer.previousPage()),
        }),
        forDocument({
          id: 'nextPage',
          run: () => withViewer((viewer) => viewer.nextPage()),
        }),
      ],
      [
        forDocument(
          { id: 'navigator', run: () => toggleLeftPanel('navigator') },
          () => leftPanelOf(useWindowStore.getState()) === 'navigator',
        ),
        forDocument(
          { id: 'documentPanel', run: () => toggleLeftPanel('document') },
          () => leftPanelOf(useWindowStore.getState()) === 'document',
        ),
        forDocument(
          { id: 'focusColumn', run: toggleFocusColumn },
          () => useDocumentsStore.getState().isFocusColumn,
        ),
      ],
      [
        forDocument(
          { id: 'leftSide', shortcut: 'F4', run: () => toggleSide('isLeftSideOpen') },
          () => useWindowStore.getState().isLeftSideOpen,
        ),
        {
          id: 'rightSide',
          shortcut: 'Shift+F4',
          run: () => toggleSide('isRightSideOpen'),
          unavailable: () => {
            const { tab, workspace } = useWindowStore.getState();
            return tab === 'workspace' && workspace !== 'home' ? null : 'noDocument';
          },
          isCurrent: () => useWindowStore.getState().isRightSideOpen,
        },
      ],
      [toolCommand('selectTool', 'select'), toolCommand('handTool', 'hand')],
      [
        {
          id: 'fullScreen',
          shortcut: 'F11',
          macShortcut: 'Ctrl+Mod+F',
          run: () => controlWindow('toggleFullscreen'),
        },
      ],
    ],
  },
  {
    id: 'comment',
    groups: [
      [
        markCommand({ id: 'highlight', shortcut: 'Mod+Shift+H' }, 'highlight'),
        markCommand({ id: 'underline' }, 'underline'),
        markCommand({ id: 'strikeThrough' }, 'strikeThrough'),
        markCommand({ id: 'stickyNote', shortcut: 'Mod+Shift+N' }, 'note'),
      ],
      [
        markCommand({ id: 'textBox' }, 'textBox'),
        markCommand({ id: 'drawing' }, 'drawing'),
        markCommand({ id: 'rectangle' }, 'rectangle'),
        markCommand({ id: 'ellipse' }, 'ellipse'),
        markCommand({ id: 'line' }, 'line'),
        markCommand({ id: 'arrow' }, 'arrow'),
        markCommand({ id: 'stamp' }, 'stamp'),
      ],
      [
        {
          id: 'exportComments',
          workspace: 'review',
          run: () => showDialog('exportComments'),
          unavailable: () => {
            const document = shownDocument();
            if (!document) return 'noDocument';
            return document.mayExtract ? null : 'exportForbidden';
          },
        },
      ],
    ],
  },
  {
    id: 'pages',
    groups: [
      [
        pagesCommand('rotateLeft', () => rotatePages(-1)),
        pagesCommand('rotateRight', () => rotatePages(1)),
        pagesCommand('movePagesUp', () => movePages(-1)),
        pagesCommand('movePagesDown', () => movePages(1)),
        pagesCommand('duplicatePages', duplicatePages),
        pagesCommand('deletePages', deletePages, (count, all) =>
          count === all ? 'lastPage' : null,
        ),
      ],
      [
        pagesCommand('insertBlank', insertBlank),
        pagesCommand('insertPages', () => askForSource('insert')),
        pagesCommand('replacePages', () => askForSource('replace')),
        newFilesCommand('extractPages', extractPages),
      ],
      [
        { id: 'combineFiles', workspace: 'organize', run: () => showDialog('combine') },
        newFilesCommand(
          'splitFile',
          () => showDialog('split'),
          (count) => (count < 2 ? 'onePage' : null),
        ),
      ],
      [
        pagesCommand('cropPages', startCrop),
        stampCommand('headerFooter', 'header', startStamp),
        stampCommand('pageNumbers', 'numbers', startStamp),
        stampCommand('watermark', 'watermark', startStamp),
      ],
      [
        stampCommand('removeHeader', 'header', removeStamp, true),
        stampCommand('removeNumbers', 'numbers', removeStamp, true),
        stampCommand('removeWatermark', 'watermark', removeStamp, true),
      ],
    ],
  },
  {
    id: 'forms',
    groups: [
      [
        forDocument({ id: 'fillForms', run: openForms }, () => {
          const { tab, isForms } = useWindowStore.getState();
          return tab === 'workspace' && isForms;
        }),
        formCommand(
          'highlightFields',
          () => useFormStore.setState(({ isHighlighted }) => ({ isHighlighted: !isHighlighted })),
          { isCurrent: () => useFormStore.getState().isHighlighted },
        ),
      ],
      [
        formCommand('clearForm', () => showDialog('clearForm'), {
          check: (id) => (changesToClear(id).length > 0 ? null : 'formEmpty'),
        }),
        formCommand('saveFilled', () => withDocument(saveFilled)),
      ],
    ],
  },
  {
    id: 'protect',
    groups: [
      [
        protectCommand('setPassword', 'setPassword'),
        protectCommand('securityProperties', 'security'),
      ],
      [
        redactCommand('redact', () => startRedactTool('text'), 'text'),
        redactCommand('redactArea', () => startRedactTool('area'), 'area'),
        redactCommand('redactSearch', searchToMark),
        redactCommand('redactApply', () => showDialog('redact')),
      ],
      [
        {
          ...protectCommand('visualSignature', 'visualSignature'),
          unavailable: () => {
            const document = shownDocument();
            if (!document) return 'noDocument';
            return document.mayEdit ? null : 'changesForbidden';
          },
        },
        {
          id: 'verifySignatures',
          workspace: 'protect',
          run: toggleSignatures,
          unavailable: () => (shownDocument() ? null : 'noDocument'),
          isCurrent: () => {
            const { workspace, panel } = useWindowStore.getState();
            return (
              workspace === 'protect' && panel === null && useSignaturesStore.getState().isOpen
            );
          },
        },
      ],
    ],
  },
  {
    id: 'tools',
    groups: [
      [
        {
          id: 'allTools',
          run: openTools,
          isCurrent: () => useWindowStore.getState().tab === 'tools',
        },
        { id: 'commandPalette', shortcut: 'Mod+K', run: () => showDialog('palette') },
      ],
      [
        {
          id: 'recogniseText',
          workspace: 'process',
          run: () => askToRecognise(),
          unavailable: () => {
            const document = shownDocument();
            if (!document) return 'noDocument';
            if (!document.mayEdit && !document.mayExtract) return 'changesForbidden';
            return isRecognising() ? 'recognising' : null;
          },
        },
        { id: 'convert', run: () => openWorkspace('process') },
      ],
      [
        { id: 'imagesToPdf', workspace: 'process', run: () => showDialog('imagesToPdf') },
        { id: 'textToPdf', workspace: 'process', run: () => showDialog('textToPdf') },
        {
          id: 'officeToPdf',
          workspace: 'process',
          run: () => showDialog('officeToPdf'),
          unavailable: () => (isExporting() ? 'exporting' : null),
        },
        exportCommand('makeSmaller'),
      ],
      [
        {
          id: 'jobs',
          run: () => togglePanel('jobs'),
          isCurrent: () => useWindowStore.getState().panel === 'jobs',
        },
      ],
    ],
  },
  {
    id: 'window',
    groups: [
      [
        { id: 'minimize', macShortcut: 'Mod+M', run: () => controlWindow('minimize') },
        { id: 'maximize', run: () => controlWindow('toggleMaximize') },
      ],
      [
        {
          id: 'nextTab',
          shortcut: 'Ctrl+Tab',
          run: () => moveToTab(1),
          unavailable: () => (hasTabs() ? null : 'noTab'),
        },
        {
          id: 'previousTab',
          shortcut: 'Ctrl+Shift+Tab',
          run: () => moveToTab(-1),
          unavailable: () => (hasTabs() ? null : 'noTab'),
        },
      ],
    ],
  },
  {
    id: 'help',
    groups: [
      [
        { id: 'help', shortcut: 'F1', run: () => showDialog('help') },
        { id: 'shortcuts', shortcut: 'Mod+/', run: () => openSettings('shortcuts') },
      ],
      [
        {
          id: 'checkUpdates',
          run: openUpdates,
          news: () => {
            const version = waitingVersion();
            const { step } = useUpdatesStore.getState();
            const key = step === 'downloading' || step === 'ready' ? step : 'available';
            return version ? { key, version } : null;
          },
        },
        { id: 'reportProblem', run: () => showDialog('reportProblem') },
      ],
      [
        { id: 'licences', run: () => showDialog('licences') },
        { id: 'privacy', run: () => openSettings('privacy') },
        { id: 'about', run: () => showDialog('about') },
      ],
    ],
  },
];

/** Every command in menu order. */
export const COMMANDS = MENUS.flatMap((menu) => menu.groups.flat());

const byId = new Map(COMMANDS.map((command) => [command.id, command]));

/**
 * Finds a command.
 *
 * @param {string} id Its id.
 * @returns {Command} The command.
 * @throws {Error} When there is no such command, which is a mistake in the code.
 */
export function getCommand(id) {
  const command = byId.get(id);
  if (!command) throw new Error(`Unknown command: ${id}`);
  return command;
}

/**
 * Gives the keys of a command on a system.
 *
 * @param {Command} command The command.
 * @param {Os} os The system.
 * @returns {string | undefined} For example `Mod+K`.
 */
export function shortcutOf(command, os) {
  return (os === 'macos' && command.macShortcut) || command.shortcut;
}

/**
 * Tells why a command cannot be used now.
 *
 * @param {Command} command The command.
 * @returns {string | null} Key of the reason in `commands:reason`, or null when it can be used.
 */
export function unavailableReason(command) {
  return command.unavailable?.() ?? null;
}

/**
 * Runs a command when it can be used.
 *
 * @param {string} id Its id.
 * @returns {boolean} True when it ran.
 */
export function runCommand(id) {
  const command = getCommand(id);
  if (unavailableReason(command)) return false;
  command.run();
  return true;
}
