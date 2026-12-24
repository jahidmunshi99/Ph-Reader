/**
 * @file The tools as people look for them, on Home and on the Tools page. Each one opens the
 * workspace it is in, and Combine and Recognise text also their dialogs. The names are in `locales/en/common.json` under `tool`.
 */
import {
  Combine,
  Files,
  MessageSquare,
  ScanText,
  Shield,
  TextCursorInput,
  Type,
  Upload,
} from 'lucide-react';
import { askToRecognise } from '../features/recognise/recognise-actions.js';
import { openForms, openWorkspace, showDialog } from '../stores/window-store.js';

/** @typedef {(typeof TOOLS)[number]} Tool */

export const TOOLS = /** @type {const} */ ([
  { id: 'comment', icon: MessageSquare, workspace: 'review' },
  { id: 'edit', icon: Type, workspace: 'edit' },
  { id: 'organize', icon: Files, workspace: 'organize' },
  { id: 'combine', icon: Combine, workspace: 'organize' },
  { id: 'forms', icon: TextCursorInput, workspace: 'read' },
  { id: 'protect', icon: Shield, workspace: 'protect' },
  { id: 'recognise', icon: ScanText, workspace: 'process' },
  { id: 'convert', icon: Upload, workspace: 'process' },
]);

/**
 * Opens a tool.
 *
 * @param {Tool} tool Which one.
 */
export function openTool({ id, workspace }) {
  if (id === 'forms') openForms();
  else openWorkspace(workspace);
  if (id === 'combine') showDialog('combine');
  if (id === 'recognise') askToRecognise();
}
