/**
 * @file The sections of Settings, in the order of the approved design (S20). Language is left out
 * while the app has only one.
 */
import {
  BookOpen,
  Clock3,
  Keyboard,
  Pencil,
  Printer,
  RefreshCw,
  ScanText,
  Settings,
  Shield,
  Sun,
  Wrench,
} from 'lucide-react';

/**
 * @typedef {'general' | 'appearance' | 'reading' | 'editing' | 'ocr' | 'print' | 'privacy' | 'storage' | 'updates' | 'shortcuts' | 'advanced'} SectionId
 */

/** @type {{ id: SectionId, icon: import('lucide-react').LucideIcon }[]} */
export const SECTIONS = [
  { id: 'general', icon: Settings },
  { id: 'appearance', icon: Sun },
  { id: 'reading', icon: BookOpen },
  { id: 'editing', icon: Pencil },
  { id: 'ocr', icon: ScanText },
  { id: 'print', icon: Printer },
  { id: 'privacy', icon: Shield },
  { id: 'storage', icon: Clock3 },
  { id: 'updates', icon: RefreshCw },
  { id: 'shortcuts', icon: Keyboard },
  { id: 'advanced', icon: Wrench },
];
