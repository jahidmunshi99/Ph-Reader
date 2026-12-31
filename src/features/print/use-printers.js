/**
 * @file Keeps the list of printers and what the chosen one can do.
 */
import { useEffect, useState } from 'react';
import { logProblem } from '../../services/native/log.js';
import { describePrinter, listPrinters } from '../../services/native/printing.js';

/**
 * @typedef {import('../../services/native/printing.js').Printer} Printer
 * @typedef {import('../../services/native/printing.js').Abilities} Abilities
 *
 * @typedef {object} Printers
 * @property {Printer[] | null} list All printers, or null while they are looked for.
 * @property {Printer | null} printer The chosen one.
 * @property {Abilities | null} abilities What it can do, or null while it is not known.
 * @property {boolean} isAsking Whether the printer is asked, for example about another paper.
 * @property {string | null} problem Code of what went wrong.
 * @property {(name: string) => void} choosePrinter Chooses a printer with its usual paper.
 * @property {(paper: number) => void} choosePaper Chooses a paper of the printer.
 * @property {() => void} lookAgain Looks for printers again.
 */

/**
 * Looks for the printers of this computer.
 *
 * @param {boolean} isUsed False where the print window of the system does all of it.
 * @param {string | null} preferred Name of the printer to begin with, or null for the usual one.
 * @returns {Printers} The printers.
 */
export function usePrinters(isUsed, preferred) {
  const [round, setRound] = useState(0);
  const [found, setFound] = useState(
    /** @type {{ round: number, list: Printer[], problem: string | null } | null} */ (null),
  );
  const [wish, setWish] = useState(
    /** @type {{ name: string | null, paper: number | null }} */ ({ name: preferred, paper: null }),
  );
  const [answer, setAnswer] = useState(
    /** @type {{ name: string, key: string, abilities: Abilities | null, problem: string | null } | null} */ (
      null
    ),
  );

  useEffect(() => {
    if (!isUsed) return undefined;
    let isHere = true;
    listPrinters().then(
      (list) => isHere && setFound({ round, list, problem: null }),
      (error) => {
        void logProblem('print', error);
        if (isHere) setFound({ round, list: [], problem: error.code ?? 'INTERNAL' });
      },
    );
    return () => {
      isHere = false;
    };
  }, [isUsed, round]);

  const list = found?.round === round ? found.list : null;
  const printer =
    list?.find(({ name }) => name === wish.name) ??
    list?.find(({ isDefault }) => isDefault) ??
    list?.[0] ??
    null;
  const name = printer?.name ?? null;
  const paper = name === wish.name || wish.name === null ? wish.paper : null;
  const key = JSON.stringify([round, name, paper]);

  useEffect(() => {
    if (name === null) return undefined;
    let isHere = true;
    describePrinter(name, paper).then(
      (abilities) => isHere && setAnswer({ name, key, abilities, problem: null }),
      (error) => {
        void logProblem('print', error);
        const problem = error.code ?? 'INTERNAL';
        if (isHere) setAnswer({ name, key, abilities: null, problem });
      },
    );
    return () => {
      isHere = false;
    };
  }, [name, paper, key]);

  const isAnswered = answer?.key === key;
  return {
    list,
    printer,
    // What is known stays while the same printer is asked about another paper.
    abilities: name !== null && answer?.name === name ? answer.abilities : null,
    isAsking: name !== null && !isAnswered,
    problem: (list && found?.problem) || (isAnswered && answer.problem) || null,
    choosePrinter: (next) => setWish({ name: next, paper: null }),
    choosePaper: (next) => setWish({ name, paper: next }),
    lookAgain: () => setRound(round + 1),
  };
}
