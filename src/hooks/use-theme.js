/**
 * @file Chooses the colours: what the person set, or what the system uses.
 */
import { useEffect } from 'react';

/** @typedef {'system' | 'light' | 'dark'} ThemeChoice */

const DARK = '(prefers-color-scheme: dark)';
const MORE_CONTRAST = '(prefers-contrast: more)';

/**
 * Applies the theme and follows the system while the choice is `system`. A Windows contrast theme
 * needs nothing here: `tokens.css` hands over to the system's own colours.
 *
 * @param {ThemeChoice} choice The person's choice.
 */
export function useTheme(choice) {
  useEffect(() => {
    const queries = [window.matchMedia(DARK), window.matchMedia(MORE_CONTRAST)];
    const apply = () => {
      const [dark, contrast] = queries.map((query) => query.matches);
      const system = contrast ? 'high-contrast' : dark ? 'dark' : 'light';
      document.documentElement.dataset.theme = choice === 'system' ? system : choice;
    };
    apply();
    for (const query of queries) query.addEventListener('change', apply);
    return () => {
      for (const query of queries) query.removeEventListener('change', apply);
    };
  }, [choice]);
}
