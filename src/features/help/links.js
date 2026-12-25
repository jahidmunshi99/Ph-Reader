/**
 * @file Pages of the project that the Help menu and About open in the browser. The app itself
 * sends nothing there.
 */

const PROJECT = 'https://github.com/jahidmunshi99/Ph-Reader';

/**
 * Gives the page of a version, with everything that changed in it.
 *
 * @param {string} version For example `0.3.0`.
 * @returns {string} The address.
 */
export function releasePage(version) {
  return `${PROJECT}/releases/tag/v${encodeURIComponent(version)}`;
}

/** Address by the dialog that asks before it is opened. */
export const PROJECT_LINKS = { sourceCode: PROJECT, reportProblem: `${PROJECT}/issues/new` };
