/**
 * @file Shows on the pages where the digital signatures are and what was added after signing, while
 * the panel is open (S16).
 */
import { createPortal } from 'react-dom';
import { Button } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '../../components/common/Tooltip.jsx';
import { chooseSignature, useSignaturesStore } from '../../stores/signatures-store.js';
import { placeStyle } from '../review/on-page.js';
import { useIsSignaturesShown } from './SignaturesPanel.jsx';

/**
 * Draws the outlines on all pages that are shown.
 *
 * @param {object} props
 * @param {import('../../stores/documents-store.js').OpenDocument} props.document The document.
 * @param {import('../../services/pdf/mark-layers.js').MarkLayer[]} props.layers The pages.
 * @returns {import('react').ReactNode} The outlines.
 */
export function SignatureLayers({ document: { id }, layers }) {
  const { t } = useTranslation();
  const isShown = useIsSignaturesShown();
  const checked = useSignaturesStore((state) => state.checked[id]);
  if (!isShown || !checked?.found) return null;
  const { signatures, revisions } = checked.found;
  const chosen = signatures[checked.chosen ?? -1];
  // A new signature has its own outline.
  const isSigned = (/** @type {{ page: number, rect: number[] }} */ place) =>
    signatures.some(({ page, rect }) => page === place.page && String(rect) === String(place.rect));
  const places = (chosen?.changed?.places ?? []).filter((place) => !isSigned(place));
  // With several revisions between it is not said which one it was.
  const isNext = chosen?.revision === revisions.length - 2;
  const title = isNext
    ? t('signatures.addedIn', { number: revisions.length })
    : t('signatures.addedLater');
  return layers.map((layer) =>
    createPortal(
      <>
        {signatures.map(
          ({ field, page, rect, signer }, index) =>
            page === layer.page &&
            rect[2] > rect[0] &&
            rect[3] > rect[1] && (
              <Button
                key={field}
                aria-label={t('signatures.onPage', { name: signer || t('signatures.noName') })}
                aria-current={index === checked.chosen || undefined}
                onPress={() => chooseSignature(id, index)}
                style={placeStyle(layer, rect)}
                className="signature-place"
              />
            ),
        )}
        {places.map(({ page, rect, isField, author }, index) => {
          if (page !== layer.page) return null;
          const what = isField
            ? t('signatures.fieldChanged')
            : author
              ? t('signatures.commentBy', { author })
              : t('signatures.comment');
          return (
            <Tooltip key={index} text={title} detail={what}>
              <Button
                aria-label={`${title}. ${what}`}
                style={placeStyle(layer, rect)}
                className="added-place"
              />
            </Tooltip>
          );
        })}
      </>,
      layer.element,
      `signatures-${layer.page}`,
    ),
  );
}
