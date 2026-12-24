/**
 * @file Gives the name of a field, also of one that its author gave none.
 */
import { useTranslation } from 'react-i18next';

/**
 * Names fields.
 *
 * @returns {(placed: import('./form-actions.js').PlacedField) => string} Gives the name of one.
 */
export function useFieldName() {
  const { t } = useTranslation();
  return ({ label, number }) => label || t('forms.unnamed', { number });
}
