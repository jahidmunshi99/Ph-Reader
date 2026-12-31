/**
 * @file Which paper can be chosen and which one is: that of the printer, or the usual sizes where the
 * print window of the system talks to the printer.
 */
import { useEffect, useRef, useState } from 'react';
import { logProblem } from '../../services/native/log.js';
import { windowPaper } from '../../services/native/printing.js';
import { USUAL_MARGINS } from '../../services/print/layout.js';
import { paperLabel, paperOfSize, USUAL_PAPERS, usualPaper } from '../../services/print/papers.js';

/**
 * @typedef {object} PaperChoice
 * @property {{ value: string, label: string }[]} options What can be chosen.
 * @property {import('../../services/print/papers.js').Paper} paper What is chosen.
 * @property {import('../../services/print/layout.js').Margins} margins What cannot be printed on.
 * @property {(id: string) => void} choose Chooses another one.
 */

/** The paper of the system when it is not one of the usual sizes. */
const OTHER = 'other';

/**
 * Keeps the choice of paper.
 *
 * @param {import('./use-printers.js').Printers} printers The printers.
 * @param {boolean} isSystem Whether the print window of the system may already have a paper.
 * @param {string} otherName What a paper of the system without a known name is called.
 * @param {import('../../services/native/settings.js').PrintSettings['paper']} preferred The paper to
 *   begin with.
 * @returns {PaperChoice} The paper.
 */
export function usePaper({ abilities, choosePaper }, isSystem, otherName, preferred) {
  const [first, setFirst] = useState(
    /** @type {{ width: number, height: number } | null} */ (null),
  );
  const [wish, setWish] = useState(
    /** @type {string | null} */ (preferred === 'printer' ? null : preferred),
  );
  const isChosen = useRef(false);
  const seen = useRef(/** @type {typeof abilities} */ (null));
  useEffect(() => {
    if (!isSystem) return undefined;
    let isHere = true;
    windowPaper(null).then(
      (paper) => isHere && setFirst(paper),
      (error) => logProblem('print', error),
    );
    return () => {
      isHere = false;
    };
  }, [isSystem]);

  // The printer is asked for the preferred paper, until the person chooses one.
  useEffect(() => {
    // Each answer is looked at once, also when the printer keeps to its own paper.
    if (isChosen.current || !abilities || seen.current === abilities) return;
    seen.current = abilities;
    const found = abilities.papers.find((paper) => paperOfSize(paper)?.id === preferred);
    if (found && found.id !== abilities.paper) choosePaper(found.id);
  }, [abilities, choosePaper, preferred]);

  if (abilities && abilities.papers.length > 0) {
    const papers = abilities.papers.map((paper) => ({ ...paper, id: String(paper.id) }));
    const chosen = papers.find(({ id }) => id === String(abilities.paper)) ?? papers[0];
    return {
      options: papers.map((paper) => ({ value: paper.id, label: paperLabel(paper) })),
      paper: /** @type {PaperChoice['paper']} */ (chosen),
      margins: abilities.margins,
      choose: (id) => {
        isChosen.current = true;
        choosePaper(Number(id));
      },
    };
  }
  const known = first && paperOfSize(first);
  const papers = [...USUAL_PAPERS];
  if (first && !known) papers.unshift({ ...first, id: OTHER, name: otherName });
  const usual = first ? (known?.id ?? OTHER) : usualPaper(navigator.language);
  const chosen = papers.find(({ id }) => id === (wish ?? usual));
  return {
    options: papers.map((paper) => ({ value: paper.id, label: paperLabel(paper) })),
    paper: /** @type {PaperChoice['paper']} */ (chosen),
    margins: USUAL_MARGINS,
    choose: setWish,
  };
}
