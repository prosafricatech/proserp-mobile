// Number formatting shared by the POS reports, their PDFs and Excel exports. Exact ports of the
// web helpers so figures read the same on both.

// Port of live-repo src/lib/utils/amounts.ts: amounts between -0.05 and 0.05 are rounding noise
// in reports, so they show as 0 (no stray minus sign, no fake balance).
export const AMOUNT_ZERO_TOLERANCE = 0.05;

export const zeroIfNegligible = (value: number | null | undefined): number => {
  const n = Number(value) || 0;
  return Math.abs(n) <= AMOUNT_ZERO_TOLERANCE ? 0 : n;
};

// Web roundTo2: values that round to zero (e.g. -0.0000001) must not show a minus sign.
export const roundTo2 = (value: number) => Math.round(value * 100) / 100 || 0;

// value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fixed2 = (value: number | null | undefined) =>
  (Number(value) || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Web `fmt` / `formatAmount` of the reports that hide rounding noise.
export const negligibleFixed2 = (value: number | null | undefined) =>
  fixed2(zeroIfNegligible(value));

// value.toLocaleString('en-US', { maximumFractionDigits: 2 }) followed by the unit symbol.
export const quantityWithUnit = (value: number, unitSymbol?: string | null) =>
  `${(Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}${
    unitSymbol ? ` ${unitSymbol}` : ''
  }`;

// value.toLocaleString('en-US', { style: 'currency', currency }). Falls back to "CODE 1,234.00"
// when the code is missing or unsupported (web would throw there).
export const currencyAmount = (value: number, currencyCode?: string | null) => {
  try {
    return (Number(value) || 0).toLocaleString('en-US', {
      style: 'currency',
      currency: currencyCode || undefined,
    });
  } catch {
    return `${currencyCode ?? ''} ${fixed2(value)}`.trim();
  }
};
