/**
 * @file The seven workspaces of the rail, in order. Ctrl+1 to Ctrl+7 open them.
 */
import {
  BookOpen,
  Home,
  LayoutGrid,
  MessageSquareText,
  Pencil,
  Shield,
  Workflow,
} from 'lucide-react';

/** Workspace ids; each one has its texts in `locales/en/common.json` under `workspace`. */
export const WORKSPACES = /** @type {const} */ ([
  { id: 'home', icon: Home },
  { id: 'read', icon: BookOpen },
  { id: 'review', icon: MessageSquareText },
  { id: 'edit', icon: Pencil },
  { id: 'organize', icon: LayoutGrid },
  { id: 'protect', icon: Shield },
  { id: 'process', icon: Workflow },
]);

/** @typedef {(typeof WORKSPACES)[number]['id']} WorkspaceId */
