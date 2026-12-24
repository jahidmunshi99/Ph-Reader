/**
 * @file The small picture of a page.
 */
import { useEffect, useRef, useState } from 'react';
import { getThumbnail } from '../../services/pdf/thumbnails.js';
import { useRevision } from '../../stores/documents-store.js';
import { StampsOnThumbnail } from '../organize/StampsOnThumbnail.jsx';
import { useStamps } from '../organize/use-stamps.js';
import { classNames } from '../../utils/class-names.js';

/**
 * Draws the picture as soon as it can be seen. Its name is spoken by what it stands in.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {number} props.page The page, from 1.
 * @param {boolean} props.isCurrent Whether it is the page on the screen.
 * @param {number} [props.width] Width of the picture in pixels.
 * @param {boolean} [props.isSnug] Puts the edge around the page itself, so that wide pages look wide.
 * @param {string} props.className Its width and height while it is empty.
 * @returns {import('react').JSX.Element} The picture.
 */
export function Thumbnail({ id, page, isCurrent, width, isSnug, className }) {
  const revision = useRevision(id);
  const hidden = useStamps(id).hidden.join(' ');
  const box = useRef(/** @type {HTMLSpanElement | null} */ (null));
  const [picture, setPicture] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    if (!box.current) return undefined;
    /** @type {AbortController | null} */
    let wait = null;
    const watch = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.at(-1)?.isIntersecting;
        if (!isVisible) {
          wait?.abort();
          wait = null;
        } else if (!wait) {
          const now = new AbortController();
          wait = now;
          void getThumbnail(id, page, now.signal, width, hidden).then((drawn) => {
            if (now.signal.aborted || !drawn) return;
            setPicture(drawn);
            watch.disconnect();
          });
        }
      },
      { rootMargin: '100px' },
    );
    watch.observe(box.current);
    return () => {
      wait?.abort();
      watch.disconnect();
    };
  }, [id, page, width, hidden, revision]);

  const edge = isCurrent ? 'border-accent-base outline outline-accent-base' : 'border-line-divider';
  const hasOwnEdge = isSnug && picture;
  return (
    <span
      ref={box}
      className={classNames(
        'relative grid place-content-center overflow-hidden',
        hasOwnEdge ? 'p-px' : classNames('border bg-page-paper', edge),
        className,
      )}
    >
      {picture && (
        <img
          src={picture}
          alt=""
          draggable={false}
          className={classNames('max-h-full max-w-full', isSnug && classNames('border', edge))}
        />
      )}
      {picture && <StampsOnThumbnail id={id} position={page} />}
    </span>
  );
}
