// Mobile helper for the Subscriptions form: the selection types and web SubscriptionsForm's
// totals, kept apart from the screens so the arithmetic reads like web's effects.

import type {
  ModuleAdditionalFeatureOption,
  SubscriptionModuleOption,
} from '../../../../api/modules/organizations/subscriptions/services';

/** A module in web's modulesSelected: its option with the monthly rate being subscribed. */
export type SelectedModule = SubscriptionModuleOption & { monthly_rate: number };

/** A feature in web's additionalFeaturesSelected. */
export type SelectedFeature = ModuleAdditionalFeatureOption;

/** Web additionalFeatureValues: what each feature row shows. */
export type FeatureValues = Record<number, { quantity: number; rate: number }>;

// Web sanitizedNumber(x) || 0: commas dropped, NaN / null / undefined become 0.
export const sanitized = (value: unknown) => {
  const parsed = typeof value === 'string' ? parseFloat(value.replace(/,/g, '')) : Number(value);
  return parsed || 0;
};

// Web value.toLocaleString() (en-US on mobile).
export const formatNumber = (value?: number | null) => (value || 0).toLocaleString('en-US');

// Web: modulesSelected.reduce((total, module) => total + (module.monthly_rate || 0), 0).
export const modulesMonthlyCost = (modulesSelected: SelectedModule[]) =>
  modulesSelected.reduce((total, module) => total + (module.monthly_rate || 0), 0);

// Web (a new subscription): only the selected features that one of the selected modules offers.
export const featuresMonthlyCost = (
  featuresSelected: SelectedFeature[],
  modulesSelected: SelectedModule[]
) =>
  featuresSelected.reduce((total, feature) => {
    const inSelectedModules = modulesSelected.some((module) =>
      module.additional_features?.some((moduleFeature) => moduleFeature.id === feature.id)
    );
    return inSelectedModules ? total + (feature.quantity || 0) * (feature.rate || 0) : total;
  }, 0);

// Web AdditionalFeatures' list when the tab opens: each feature of the selected modules once,
// then the selected features none of them offers (selected before their module was unticked).
export const featureRows = (
  modulesSelected: SelectedModule[],
  featuresSelected: SelectedFeature[]
): ModuleAdditionalFeatureOption[] => {
  const seen = new Set<number>();
  const rows: ModuleAdditionalFeatureOption[] = [];
  modulesSelected.forEach((module) =>
    module.additional_features?.forEach((feature) => {
      if (!seen.has(feature.id)) {
        seen.add(feature.id);
        rows.push(feature);
      }
    })
  );
  featuresSelected.forEach((feature) => {
    if (!seen.has(feature.id)) {
      seen.add(feature.id);
      rows.push(feature);
    }
  });
  return rows;
};
