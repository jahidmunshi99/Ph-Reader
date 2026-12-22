/**
 * @file Shows every design part on one page for the browser tests and for looking at them by hand:
 * `pnpm dev`, then http://localhost:1420/tests/gallery/?theme=dark. Not part of the app.
 */
import { FolderOpen, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, IconButton, LinkButton } from '../../src/components/common/Button.jsx';
import {
  Checkbox,
  RadioGroup,
  SegmentedChoice,
  Switch,
} from '../../src/components/common/Choice.jsx';
import { Dialog } from '../../src/components/common/Dialog.jsx';
import { SearchField, Select, TextField } from '../../src/components/common/Field.jsx';
import { Banner, Notice } from '../../src/components/common/Message.jsx';
import { Progress } from '../../src/components/common/Progress.jsx';
import { Shortcut } from '../../src/components/common/Shortcut.jsx';
import { startLocalization } from '../../src/locales/index.js';
import '../../src/styles/index.css';

const speeds = [
  { value: 'fast', label: 'Fast' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'best', label: 'Best' },
];

/**
 * Draws all parts.
 *
 * @returns {import('react').JSX.Element} The page.
 */
function Gallery() {
  const [isOn, setIsOn] = useState(true);
  const [speed, setSpeed] = useState('balanced');
  const [text, setText] = useState('Annual-Report-2026');
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [presses, setPresses] = useState(0);
  const press = () => setPresses((count) => count + 1);
  return (
    <main className="grid gap-6 p-8">
      <h1 className="text-title-l font-bold">Design parts</h1>
      <p>Pressed {presses} times</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button look="primary" icon={Save} onPress={() => setIsOpen(true)}>
          Save copy…
        </Button>
        <Button onPress={press}>Cancel</Button>
        <Button look="soft" icon={Plus} onPress={press}>
          Add files…
        </Button>
        <Button look="danger" onPress={press}>
          Apply redactions
        </Button>
        <Button look="quiet" size="toolbar" icon={FolderOpen} onPress={press} shortcut="Ctrl+O">
          Open
        </Button>
        <Button unavailableReason="Open a document first" onPress={press}>
          Export
        </Button>
        <IconButton name="Delete page" icon={Trash2} shortcut="Del" onPress={press} />
        <IconButton name="Undo" icon={Trash2} unavailableReason="Nothing to undo" onPress={press} />
        <LinkButton onPress={press}>Report a problem…</LinkButton>
        <Shortcut keys="Ctrl+K" />
      </div>
      <div className="flex flex-wrap items-start gap-8">
        <SegmentedChoice name="Quality" options={speeds} value={speed} onChange={setSpeed} />
        <RadioGroup name="Pages" options={speeds} value={speed} onChange={setSpeed} />
        <Switch name="Remember recent files" isOn={isOn} onChange={setIsOn} />
        <Checkbox isChecked={isOn} onChange={setIsOn}>
          Keep bookmarks
        </Checkbox>
        <Select name="Page view" options={speeds} value={speed} onChange={setSpeed} />
      </div>
      <div className="grid max-w-3xl grid-cols-3 items-end gap-6">
        <TextField label="File name" value={text} onChange={setText} help="Without the ending" />
        <TextField label="Page" value="52" onChange={() => {}} error="This file has 48 pages." />
        <SearchField
          label="Search settings"
          placeholder="Search all settings"
          value={query}
          onChange={setQuery}
        >
          <Shortcut keys="Ctrl+F" />
        </SearchField>
      </div>
      {
        /** @type {const} */ (['danger', 'warning', 'success', 'info']).map((tone) => (
          <div key={tone} className="grid gap-2">
            <Banner
              tone={tone}
              title={`A ${tone} banner`}
              text="Your original file has not changed."
              actions={<Button onPress={press}>Try again</Button>}
              onClose={press}
            />
            <Notice tone={tone} title={`A ${tone} notice`} text="It stays while it is true." />
          </div>
        ))
      }
      <Progress label="Recognising text" percent={39} />
      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Save as a copy?"
        actions={
          <>
            <Button onPress={() => setIsOpen(false)}>Cancel</Button>
            <Button look="primary" onPress={() => setIsOpen(false)}>
              Save copy…
            </Button>
          </>
        }
      >
        <p>This file is signed. Your changes go into a new file.</p>
      </Dialog>
    </main>
  );
}

const theme = new URLSearchParams(location.search).get('theme');
if (theme) document.documentElement.dataset.theme = theme;
await startLocalization();
const root = document.getElementById('root');
if (root) createRoot(root).render(<Gallery />);
