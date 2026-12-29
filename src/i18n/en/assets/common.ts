// Assets strings several asset screens share (register, depreciation runs, GL mappings,
// reports, bookings).
// Read as dictionary.assets.common. Owner: scaffold (S0); ask the coordinator to change it.
// Keep keys aligned with src/i18n/sw/assets/common.ts.
const common = {
  // ---- Mobile: the text a screen shows until it is built. ----
  comingSoon: 'This feature is coming soon. Until then, use ProsERP web.',

  // ---- Copied from web dictionary.register.form.methods
  // (src/dictionaries/en/assets/assets.json): the asset form and the GL mapping form
  // both list the depreciation methods. ----
  depreciationMethods: {
    straight_line: 'Straight Line',
    reducing_balance: 'Reducing Balance',
    fixed_percentage: 'Fixed Percentage on Cost',
    none: 'None',
  },
};

export default common;
