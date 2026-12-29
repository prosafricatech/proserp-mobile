// Port of the field rules that live-repo projectManagement/projects/profile/deliverables/
// DeliverableGroupForm.jsx and DeliverablesForm.jsx both repeat.

import * as yup from 'yup';
import { dictionary } from '../../../../../i18n';
import { toNumber } from '../../../../../lib/numbers';
import { totalWeightError, type PositionOption } from '../../../shared/weights';

const sh = dictionary.projectManagement.core.shared;

// The text a number field starts with: undefined when the backend has no value, so the field
// starts empty and counts as untouched.
export const fieldText = (value: number | string | null | undefined) =>
  value === null || value === undefined ? undefined : String(value);

// WEB-QUIRK: web's number inputs set `e.target.value ? sanitizedNumber(e.target.value) : 0`, so a
// value that is typed and then cleared becomes 0, while an untouched field keeps its default
// (undefined on a new item). A cleared quantity or contract rate therefore passes "required" and
// is saved as 0, and a cleared weight fails "greater than 0". Use as a yup number transform.
export const clearedIsZero = (_value: unknown, original: unknown) => {
  if (original === '') return 0;
  if (original === null || original === undefined) return undefined;
  return toNumber(original);
};

// The weight: untouched means no weight (null); cleared is 0, as above.
const weightValue = (_value: unknown, original: unknown) => {
  if (original === '') return 0;
  if (original === null || original === undefined) return null;
  return toNumber(original);
};

// Web weighted_percentage: optional; when given it must be above 0, at most 100, and keep the
// level's total at most 100. `allocated` is the weight the other items of the level hold.
export const weightSchema = (allocated: number) =>
  yup
    .number()
    .transform(weightValue)
    .nullable()
    .notRequired()
    .typeError(sh.weightValidNumber)
    .test(
      'greater-than-zero',
      sh.weightGreaterThanZero,
      (value) => value === null || value === undefined || value > 0
    )
    .max(100, sh.weightMax)
    .test('check-total', '', function (value) {
      const error = totalWeightError(allocated, value);
      return error ? this.createError({ message: error }) : true;
    });

// A Position option's picker value ("At the beginning" has no id).
export const positionKey = (option: PositionOption) =>
  option.id === null ? 'start' : String(option.id);
