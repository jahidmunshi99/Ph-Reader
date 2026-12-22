/**
 * The screen reader test page: the hard parts of the approved design, built with React Aria.
 * A person listens to it with NVDA or VoiceOver. The numbers match the by-hand checklist.
 */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  Button, ComboBox, Dialog, DialogTrigger, FieldError, Form, GridList, GridListItem, Heading, I18nProvider, Input,
  Keyboard, Label, ListBox, ListBoxItem, Menu, MenuItem, MenuTrigger, Modal, Popover, TextField, Text, Toolbar, Tree,
  TreeItem, TreeItemContent, UNSTABLE_Toast as Toast, UNSTABLE_ToastContent as ToastContent,
  UNSTABLE_ToastQueue as ToastQueue, UNSTABLE_ToastRegion as ToastRegion, useDragAndDrop,
} from "react-aria-components";
import { useBengaliStrings } from "./bengali-strings.js";

// macOS writes 1, 2, 3 for plain "bn-BD", so the Bengali digits are asked for by name.
const LOCALE = "bn-BD-u-nu-beng";
const digits = (number) => new Intl.NumberFormat(LOCALE).format(number);

const HEADINGS = [
  { id: "h1", title: "ভূমিকা", pages: [1] },
  {
    id: "h2", title: "২. প্রধান ফলাফলের সারসংক্ষেপ", pages: [], children: [
      { id: "h21", title: "২.১ প্রধান সূচকসমূহ", pages: [3, 4] },
      { id: "h22", title: "২.২ সরবরাহ অঞ্চল", pages: [5, 6] },
    ],
  },
  { id: "h3", title: "৩. শোধনাগার", pages: [9, 10] },
];

const toasts = new ToastQueue({ maxVisibleToasts: 1 });

function Thumbnail({ number }) {
  return <span className="thumbnail" aria-hidden="true">{digits(number)}</span>;
}

/** One heading. With `pages`, its page thumbnails are items inside it, as in the approved S05. */
function HeadingItem({ heading, withPages }) {
  const pages = withPages ? heading.pages : [];
  const children = heading.children ?? [];
  return (
    <TreeItem id={heading.id} textValue={heading.title}>
      <TreeItemContent>
        {({ hasChildItems, isExpanded }) => (
          <>
            {hasChildItems && <Button slot="chevron">{isExpanded ? "▾" : "▸"}</Button>}
            {heading.title}
          </>
        )}
      </TreeItemContent>
      {pages.map((page) => (
        <TreeItem key={page} id={`p${page}`} textValue={`পৃষ্ঠা ${digits(page)}`}>
          <TreeItemContent><Thumbnail number={page} /> পৃষ্ঠা {digits(page)}</TreeItemContent>
        </TreeItem>
      ))}
      {children.map((child) => <HeadingItem key={child.id} heading={child} withPages={withPages} />)}
    </TreeItem>
  );
}

function PageOrder() {
  const [pages, setPages] = useState([1, 2, 3, 4]);
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ "text/plain": String(key) })),
    onReorder: ({ keys, target }) => setPages((old) => {
      const rest = old.filter((page) => !keys.has(page));
      const at = rest.indexOf(target.key) + (target.dropPosition === "after" ? 1 : 0);
      return [...rest.slice(0, at), ...old.filter((page) => keys.has(page)), ...rest.slice(at)];
    }),
  });
  return (
    <GridList aria-label="পৃষ্ঠার ক্রম" selectionMode="multiple" dragAndDropHooks={dragAndDropHooks}
      items={pages.map((id) => ({ id }))}>
      {({ id }) => (
        <GridListItem textValue={`পৃষ্ঠা ${digits(id)}`}>
          <Button slot="drag">≡</Button> পৃষ্ঠা {digits(id)}
        </GridListItem>
      )}
    </GridList>
  );
}

function PasswordDialog() {
  const [errors, setErrors] = useState({});
  return (
    <DialogTrigger onOpenChange={() => setErrors({})}>
      <Button>পাসওয়ার্ড দিয়ে খুলুন</Button>
      <Modal>
        <Dialog>
          {({ close }) => (
            <Form validationErrors={errors} onSubmit={(event) => {
              event.preventDefault();
              const right = new FormData(event.currentTarget).get("password") === "1234";
              if (right) close();
              else setErrors({ password: "পাসওয়ার্ড মেলেনি। আবার লিখুন।" });
            }}>
              <Heading slot="title">এই ফাইলে পাসওয়ার্ড আছে</Heading>
              <TextField name="password" type="password" autoFocus>
                <Label>পাসওয়ার্ড</Label>
                <Input />
                <Text slot="description">পরীক্ষার পাসওয়ার্ড 1234</Text>
                <FieldError />
              </TextField>
              <Button type="submit">খুলুন</Button>
              <Button onPress={close}>বাতিল</Button>
            </Form>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  );
}

function Part({ number, title, children }) {
  return (
    <section aria-labelledby={`part-${number}`} data-region>
      <h2 id={`part-${number}`}>{digits(number)}. {title}</h2>
      {children}
    </section>
  );
}

/** F6 and Shift+F6 go to the next or previous part, as in docs/design/ACCESSIBILITY.md. */
function moveBetweenParts(event) {
  if (event.key !== "F6") return;
  event.preventDefault();
  const parts = [...document.querySelectorAll("[data-region]")];
  const here = parts.findIndex((part) => part.contains(document.activeElement));
  const step = event.shiftKey ? -1 : 1;
  const next = here < 0 ? 0 : (here + step + parts.length) % parts.length;
  parts[next].querySelector('[tabindex="0"], button, input')?.focus();
}

function ScreenReaderPage() {
  const [page, setPage] = useState("");
  const [progress, setProgress] = useState("");
  const goTo = (key) => key.startsWith("p") && setPage(`পৃষ্ঠা ${digits(Number(key.slice(1)))} দেখানো হচ্ছে`);
  const recognise = async () => {
    for (const step of ["লেখা চেনা শুরু হয়েছে", "অর্ধেক শেষ", "লেখা চেনা শেষ"]) {
      setProgress(step);
      await new Promise((done) => setTimeout(done, 2500));
    }
  };
  return (
    <I18nProvider locale={LOCALE}>
      <main className="screen-reader" lang="bn">
        <h1>স্ক্রিন রিডার পরীক্ষা</h1>
        <Part number={1} title="মেনু">
          <Toolbar aria-label="মেনু বার">
            {["ফাইল", "সম্পাদনা"].map((name) => (
              <MenuTrigger key={name}>
                <Button>{name}</Button>
                <Popover>
                  <Menu>
                    <MenuItem textValue="খুলুন"><Text slot="label">খুলুন</Text> <Keyboard>Ctrl+O</Keyboard></MenuItem>
                    <MenuItem textValue="সংরক্ষণ"><Text slot="label">সংরক্ষণ</Text> <Keyboard>Ctrl+S</Keyboard></MenuItem>
                    <MenuItem textValue="ছাপান" isDisabled><Text slot="label">ছাপান</Text></MenuItem>
                  </Menu>
                </Popover>
              </MenuTrigger>
            ))}
          </Toolbar>
        </Part>
        <Part number={2} title="শিরোনাম ও পৃষ্ঠা একসাথে (অনুমোদিত নকশা)">
          <Tree aria-label="নেভিগেটর" selectionMode="single" defaultExpandedKeys={["h2"]} onAction={goTo}>
            {HEADINGS.map((heading) => <HeadingItem key={heading.id} heading={heading} withPages />)}
          </Tree>
        </Part>
        <Part number={3} title="শিরোনাম ও পৃষ্ঠা আলাদা (বিকল্প)">
          <div className="two-lists">
            <Tree aria-label="শিরোনাম" selectionMode="single" defaultExpandedKeys={["h2"]}>
              {HEADINGS.map((heading) => <HeadingItem key={heading.id} heading={heading} />)}
            </Tree>
            <ListBox aria-label="পৃষ্ঠা" selectionMode="single" onAction={goTo}>
              {[1, 2, 3, 4, 5, 6].map((number) => (
                <ListBoxItem key={number} id={`p${number}`} textValue={`পৃষ্ঠা ${digits(number)}`}>
                  <Thumbnail number={number} /> পৃষ্ঠা {digits(number)}
                </ListBoxItem>
              ))}
            </ListBox>
          </div>
        </Part>
        <p role="status">{page}</p>
        <Part number={4} title="পাসওয়ার্ড ও ভুলের বার্তা"><PasswordDialog /></Part>
        <Part number={5} title="কাজের অগ্রগতি ও বিজ্ঞপ্তি">
          <Button onPress={recognise}>লেখা চেনা শুরু করুন</Button>
          <Button onPress={() => toasts.add({ title: "ফাইল সংরক্ষণ হয়েছে" })}>বিজ্ঞপ্তি দেখান</Button>
          <p role="status">{progress}</p>
        </Part>
        <Part number={6} title="ভাষা বাছা">
          <ComboBox>
            <Label>লেখা চেনার ভাষা</Label>
            <Input /><Button>▾</Button>
            <Popover>
              <ListBox>
                {["বাংলা", "ইংরেজি", "আরবি"].map((name) => <ListBoxItem key={name} id={name}>{name}</ListBoxItem>)}
              </ListBox>
            </Popover>
          </ComboBox>
        </Part>
        <Part number={7} title="পৃষ্ঠার ক্রম বদলানো"><PageOrder /></Part>
      </main>
      <ToastRegion queue={toasts}>
        {({ toast }) => (
          <Toast toast={toast}>
            <ToastContent><Text slot="title">{toast.content.title}</Text></ToastContent>
            <Button slot="close">✕</Button>
          </Toast>
        )}
      </ToastRegion>
    </I18nProvider>
  );
}

/** Draws the page into `element` and returns a function that removes it. */
export function showScreenReaderPage(element) {
  useBengaliStrings();
  const root = createRoot(element);
  flushSync(() => root.render(<ScreenReaderPage />));
  window.addEventListener("keydown", moveBetweenParts);
  return () => {
    window.removeEventListener("keydown", moveBetweenParts);
    flushSync(() => root.unmount());
  };
}
