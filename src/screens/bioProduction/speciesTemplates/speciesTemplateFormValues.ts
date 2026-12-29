// The values of live-repo bioProduction/speciesTemplates/SpeciesTemplateForm.tsx
// (TemplateFormData), shared by the form and its stage, activity and feeding band parts. Numbers
// are kept as the plain text the number boxes hold (NumberField), and weights in the template's
// own unit; SpeciesTemplateForm turns them into the request (grams).

import type { BioStatus, BioUnitType } from '../../../api/modules/bioProduction/types';
import type { WeightUnit } from '../shared/weightUnit';

/** Recurring work a stage calls for (StageActivities). */
export type ActivityValues = {
  name: string;
  frequency_days: string;
  grace_days: string;
  /** None: every kind of unit. */
  unit_types: BioUnitType[];
};

export type StageValues = {
  name: string;
  purpose: 'consumable' | 'bearer';
  expected_duration_days: string;
  entry_weight_g: string;
  target_weight_g: string;
  normal_mortality_pct: string;
  useful_life_days: string;
  salvage_value_per_head: string;
  activities: ActivityValues[];
};

/** A feed of a band; web's form has no box for the share, so it comes back as saved. */
export type BandFeedValues = { product_id: number; share_pct: number | string | null };

export type BandValues = {
  from_weight_g: string;
  to_weight_g: string;
  rate_start_pct: string;
  rate_end_pct: string;
  feed_products: BandFeedValues[];
};

export type TemplateFormValues = {
  name: string;
  description: string;
  tracking_mode: 'batch' | 'individual';
  count_label: string;
  weight_unit: WeightUnit;
  status: BioStatus;
  /** The ids of the products the species yields. */
  products: number[];
  stages: StageValues[];
  feeding_bands: BandValues[];
};

export const emptyStage = (): StageValues => ({
  name: '',
  purpose: 'consumable',
  expected_duration_days: '',
  entry_weight_g: '',
  target_weight_g: '',
  normal_mortality_pct: '',
  useful_life_days: '',
  salvage_value_per_head: '',
  activities: [],
});

export const emptyBand = (): BandValues => ({
  from_weight_g: '',
  to_weight_g: '',
  rate_start_pct: '',
  rate_end_pct: '',
  feed_products: [],
});

export const emptyActivity = (): ActivityValues => ({
  name: '',
  frequency_days: '',
  grace_days: '0',
  unit_types: [],
});

/** A number box left empty (or a value the form never had). */
export const isBlank = (value: unknown) => value == null || value === '';

/** Text for a number box: empty for nothing. */
export const asText = (value?: number | string | null) => (isBlank(value) ? '' : String(value));
