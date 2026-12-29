// Text fields hold strings; web's sanitizedNumber() turns "1,250.5" into 1250.5.
export const toNumber = (value: unknown) => {
  if (typeof value === 'number') return value;
  const parsed = parseFloat(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};
