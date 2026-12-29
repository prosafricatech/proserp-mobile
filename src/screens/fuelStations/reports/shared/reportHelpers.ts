// Port of live-repo fuelStation/reports helpers the five reports repeat inline: each filter form's
// yup resolver, figures as toLocaleString('en-US', 2 decimals) and the on-screen headings in the
// organization's main colour ('#29f096' in dark mode).

import { ValidationError, type AnySchema } from 'yup';
import type { Organization } from '../../../../auth/types';
import { documentColors } from '../../../../components/documents/documentHtml';

/**
 * Web's yup resolver on Filter: the first message of each invalid field, `{}` when all is well.
 * The filters live in component state, so this stands in for react-hook-form's handleSubmit.
 */
export function validateFilters(schema: AnySchema, values: object): Record<string, string> {
  try {
    schema.validateSync(values, { abortEarly: false });
    return {};
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    const errors: Record<string, string> = {};
    for (const issue of error.inner.length > 0 ? error.inner : [error]) {
      if (issue.path && !errors[issue.path]) errors[issue.path] = issue.message;
    }
    return errors;
  }
}

/** The field's error removed once it changes (web re-validates the field as it changes). */
export const withoutError = (errors: Record<string, string>, field: string) => {
  if (!errors[field]) return errors;
  const { [field]: _removed, ...rest } = errors;
  return rest;
};

/**
 * Whether Filter was pressed again with the filters of the shown report. Web asks the server on
 * every press, so the caller refetches instead of setting the same query key again.
 */
export const sameFilters = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Web's fmt / formatNumber / formatQuantity: `(value ?? 0)` with two decimals, en-US groups. */
export const fixed2 = (value: number | null | undefined) =>
  (value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Web's on-screen report headings: the main colour, or '#29f096' when the theme is dark. */
export const headingColor = (organization: Organization | undefined, isDark: boolean) =>
  isDark ? '#29f096' : organization ? documentColors(organization).main : '#2113AD';
