// The budget details and position views format amounts like web:
// toLocaleString('en-US', { style: 'currency', currency: baseCurrency?.code }). Until the
// currencies have loaded there is no code (web's Intl call throws then), so mobile shows the plain
// amount with two decimals instead.
export const formatAmount = (value: number | null | undefined, currencyCode?: string | null) => {
  const amount = Number(value) || 0;
  const plain = () =>
    amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (!currencyCode) return plain();
  try {
    return amount.toLocaleString('en-US', { style: 'currency', currency: currencyCode });
  } catch {
    return `${currencyCode} ${plain()}`;
  }
};
