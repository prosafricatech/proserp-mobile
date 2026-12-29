// Shared query keys and hooks for the organization's currencies. Ports live-repo
// masters/Currencies/CurrencySelectProvider (['currencies'] → currencyServices.getList): every
// currency picker and amount formatter reads the same cached list, and currency create and
// delete refresh it through `currencyKeys.all`.
import { useQuery } from '@tanstack/react-query';
import { currenciesApi } from '../../../api/modules/masters/currencies/services';
import type { Currency, PageResult } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';

type OrganizationId = number | string | undefined;

export const currencyKeys = {
  // The master list (ProsRqList appends { keyword, filters }) and every key below.
  all: (organizationId: OrganizationId) => ['masters', organizationId, 'currencies'],
  options: (organizationId: OrganizationId) => ['masters', organizationId, 'currencies', 'options'],
};

const NO_CURRENCIES: Currency[] = [];
const selectCurrencies = (page: PageResult<Currency>) => page.data;

/**
 * Web CurrencySelectProvider: every currency (symbol, is_base, exchangeRate). Web's provider
 * gets the first page of 10; mobile asks for them all, so a currency past the tenth still shows.
 */
export function useCurrenciesQuery(options: { enabled?: boolean; staleTime?: number } = {}) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: currencyKeys.options(authOrganization?.organization.id),
    queryFn: () => currenciesApi.list({ page: 1, limit: 1000 }),
    select: selectCurrencies,
    // Spread, so an option the caller leaves out keeps the client default (staleTime 30 s).
    ...options,
  });
}

/** The currency list itself (empty while loading). */
export function useCurrencies() {
  return useCurrenciesQuery().data ?? NO_CURRENCIES;
}
