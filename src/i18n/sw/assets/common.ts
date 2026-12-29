import type en from '../../en/assets/common';

// Swahili for dictionary.assets.common; typed against the English file.
const common: typeof en = {
  // ---- Mobile: the text a screen shows until it is built. ----
  comingSoon: 'Kipengele hiki kinakuja hivi karibuni. Kwa sasa tumia ProsERP web.',

  // ---- Copied from web dictionary.register.form.methods
  // (src/dictionaries/sw/assets/assets.json): the asset form and the GL mapping form
  // both list the depreciation methods. ----
  depreciationMethods: {
    straight_line: 'Mstari Ulionyooka',
    reducing_balance: 'Salio Linalopungua',
    fixed_percentage: 'Asilimia Isiyobadilika ya Gharama',
    none: 'Hakuna',
  },
};

export default common;
