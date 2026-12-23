/**
 * @file The small picture of a page.
 */
import { useEffect, useRef, useState } from 'react';
import { getThumbnail } from '../../services/pdf/thumbnails.js';
import { classNames } from '../../utils/class-names.js';

/**
 * Draws the picture as soon as it can be seen. Its name is spoken by what it stands in.
 *
 * @param {object} props
 * @param {number} props.id The document.
 * @param {number} props.page The page, from 1.
 * @param {boolean} props.isCurrent Whether it is the page on the screen.
 * @param {string} props.className Its width and height while it is empty.
 * @returns {import('react').JSX.Element} The picture.
 */
export function Thumbnail({ id, page, isCurrent, className }) {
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
          void getThumbnail(id, page, now.signal).then((drawn) => {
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
  }, [id, page]);

  return (
    <span
      ref={box}
      className={classNames(
        'grid place-content-center overflow-hidden border bg-page-paper',
        isCurrent ? 'border-accent-base outline outline-accent-base' : 'border-line-divider',
        className,
      )}
    >
      {picture && <img src={picture} alt="" draggable={false} className="max-h-full max-w-full" />}
    </span>
  );
}
