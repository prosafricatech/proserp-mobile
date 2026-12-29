// Port of live-repo bioProduction/animalText.ts.

import { dictionary } from '../../../i18n';

/**
 * Fills a screen string's {animals} / {Animals} with what a species is counted as ("fish",
 * "birds"), so the same screens read naturally for fish farming and poultry. Run it before
 * format(): format() leaves {animals} alone when it is not given.
 */
export const animalText = (text: string, label?: string | null) => {
  // Web falls back to the English 'fish'; mobile uses the dictionary word.
  const word = (label || dictionary.bioProduction.common.defaultAnimals).toLowerCase();

  return text
    .replace(/\{animals\}/g, word)
    .replace(/\{Animals\}/g, word.charAt(0).toUpperCase() + word.slice(1));
};
