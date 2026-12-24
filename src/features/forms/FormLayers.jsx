/**
 * @file The fields of a form over the pages (S13). While they are not used, the pages show what was
 * filled in themselves.
 */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { isSame } from '../../services/forms/fields.js';
import { getPdf } from '../../services/pdf/engine.js';
import { setShownValues } from '../../services/pdf/forms.js';
import { startEdits, useEditsStore } from '../../stores/edits-store.js';
import { loadFields, useFormStore, useIsForms } from '../../stores/form-store.js';
import { withViewer } from '../reader/reader-actions.js';
import { placedFields, useFieldValues } from './form-actions.js';
import { FieldOnPage } from './FieldOnPage.jsx';

/** @type {import('../../services/pdf/forms.js').Field[]} */
const NO_FIELDS = [];

/**
 * Draws the fields of all pages that are shown.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer[]} props.layers The pages.
 * @returns {import('react').ReactNode} The fields.
 */
export function FormLayers({ document: { id, mayFill }, layers }) {
  const isForms = useIsForms();
  const isReady = useEditsStore((state) => state[id]?.state === 'ready');
  const fields = useFormStore((state) => state.fields[id]) ?? NO_FIELDS;
  useEffect(() => {
    if (!isForms) return;
    void loadFields(id);
    if (mayFill) void startEdits(id);
  }, [id, isForms, mayFill]);
  useShownValues(id, fields, isForms);

  if (!isForms || !mayFill || !isReady) return null;
  const placed = placedFields(id);
  return layers.map((layer) =>
    createPortal(
      placed.flatMap((item) =>
        item.field.widgets
          .filter(({ page }) => page === layer.page)
          .map((widget) => (
            <FieldOnPage key={widget.id} id={id} placed={item} widget={widget} layer={layer} />
          )),
      ),
      layer.element,
      `form-${layer.page}`,
    ),
  );
}

/**
 * Lets the pages show what was filled in. While a form is being filled in, its fields lie over the
 * pages, so these are drawn again only afterwards.
 *
 * @param {number} id The document.
 * @param {import('../../services/pdf/forms.js').Field[]} fields Its fields.
 * @param {boolean} isForms Whether the form is being filled in.
 */
function useShownValues(id, fields, isForms) {
  const values = useFieldValues(id);
  const drawn = useRef(values);
  useEffect(() => {
    const pdf = getPdf(id);
    if (!pdf || fields.length === 0) return;
    setShownValues(pdf, fields, values);
    if (isForms) return;
    const before = drawn.current;
    drawn.current = values;
    const isOther = (/** @type {typeof fields[number]} */ { key, value }) =>
      !isSame(before.get(key) ?? value, values.get(key) ?? value);
    const pages = fields.filter(isOther).flatMap((field) => field.widgets.map(({ page }) => page));
    if (pages.length > 0) withViewer((viewer) => viewer.redrawPages(new Set(pages)));
  }, [id, fields, values, isForms]);
}
