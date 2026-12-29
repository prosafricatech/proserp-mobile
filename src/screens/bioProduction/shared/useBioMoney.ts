// Port of live-repo bioProduction/useBioMoney.ts: formats an amount in the organization's base
// currency, with its symbol in front, so a figure on a card reads as money rather than as a
// plain number. Falls back to the currency code when the symbol is unknown. It reads the
// currency list itself, so it needs no provider around the page.

import { useAuth } from '../../../auth/AuthProvider';
import { useCurrenciesQuery } from '../../masters/currencies/currencyQueries';

const FIVE_MINUTES = 5 * 60 * 1000;

export const useBioMoney = () => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // Web passes currencyServices.getList straight as the queryFn, so it receives the query context
  // and reads the default first page (10 currencies): a base currency past the tenth would show
  // its code instead of its symbol. Mobile asks for them all (display only).
  const { data: currencies = [] } = useCurrenciesQuery({
    staleTime: FIVE_MINUTES,
    enabled: organizationId != null,
  });

  const base = currencies.find((currency) => !!currency.is_base);
  const code = authOrganization?.organization.base_currency?.code ?? base?.code ?? '';
  const symbol = currencies.find((currency) => currency.code === code)?.symbol || code;

  return (value: number | string | null | undefined) =>
    value == null
      ? '—'
      : `${symbol ? `${symbol} ` : ''}${Number(value).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;
};
