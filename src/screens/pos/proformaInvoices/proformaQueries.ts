import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import type { Currency, Stakeholder } from '../../../api/modules/masters/types';
import { posSalesApi } from '../../../api/modules/pos/sales/services';
import { proformasApi } from '../../../api/modules/pos/proformas/services';
import { useAuth } from '../../../auth/AuthProvider';
import { useStakeholderOptionsQuery } from '../../masters/stakeholders/stakeholderQueries';

type OrgId = number | string | undefined;

// Query keys of the proformas slice: ['pos', organizationId, ...] (web keys in comments).
export const proformaKeys = {
  // Web 'proformaInvoices'. ProsRqList appends { keyword, filters }.
  list: (organizationId: OrgId) => ['pos', organizationId, 'proformaInvoices'],
  listFor: (organizationId: OrgId, salesOutletId: number | string) => [
    'pos',
    organizationId,
    'proformaInvoices',
    { sales_outlet_id: salesOutletId },
  ],
  // Web ['proformaDetails', { id }].
  allDetails: (organizationId: OrgId) => ['pos', organizationId, 'proformaDetails'],
  details: (organizationId: OrgId, id: number) => ['pos', organizationId, 'proformaDetails', id],
  // Web ['proformaRemarks'].
  remarks: (organizationId: OrgId) => ['pos', organizationId, 'proformaRemarks'],
  // Web ['stakeholders', 'customers'] and ['currencies'] are the shared stakeholderKeys.options(org,
  // 'customers') and currencyKeys.options(org) (masters/stakeholders and masters/currencies).
  // Web ['salesPerson'].
  salesPeople: (organizationId: OrgId) => ['pos', organizationId, 'salesPeople'],
  // Web ['stakeholderReceivableLedgers', stakeholderId].
  receivableLedgers: (organizationId: OrgId, stakeholderId: number | null) => [
    'pos',
    organizationId,
    'stakeholderReceivableLedgers',
    stakeholderId,
  ],
  // Web ['sellingPrice', { id, sales_outlet_id, currency_id }].
  sellingPrice: (organizationId: OrgId, params: Record<string, unknown>) => [
    'pos',
    organizationId,
    'sellingPrice',
    params,
  ],
  // The counter's sales list, refreshed after a proforma becomes a sale.
  counterSales: (organizationId: OrgId) => ['pos', organizationId, 'counterSales'],
};

export function useOrganizationId() {
  const { authOrganization } = useAuth();
  return authOrganization?.organization.id;
}

// Web EditProforma / SaleProforma / DocumentDialog: proformaServices.getProformaDetails.
export function useProformaDetails(id: number | undefined) {
  const organizationId = useOrganizationId();
  return useQuery({
    queryKey: proformaKeys.details(organizationId, id ?? 0),
    queryFn: () => proformasApi.show(id!),
    enabled: !!id,
  });
}

// Web ProformaForm: the earlier remarks offered as suggestions.
export function useProformaRemarks() {
  const organizationId = useOrganizationId();
  return useQuery({
    queryKey: proformaKeys.remarks(organizationId),
    queryFn: proformasApi.remarks,
  });
}

const NO_STAKEHOLDERS: Stakeholder[] = [];

// Web StakeholderSelectProvider type='customers': GET /stakeholders?type=customers.
export function useCustomerOptions() {
  return useStakeholderOptionsQuery('customers').data ?? NO_STAKEHOLDERS;
}

// Web ProformaSaleForm: posServices.getSalesPerson (free-text suggestions).
export function useSalesPeople() {
  const organizationId = useOrganizationId();
  return useQuery({
    queryKey: proformaKeys.salesPeople(organizationId),
    queryFn: async () => {
      const data = await posSalesApi.salesPeople();
      return Array.isArray(data) ? (data as string[]) : [];
    },
  });
}

// ---- Display helpers shared by the list, forms and on-screen document ----

// Web CurrencySelector option label.
export const currencyLabel = (currency: Currency) => `${currency.name_plural} (${currency.symbol})`;

// Web StakeholderSelector option label.
export const stakeholderLabel = (stakeholder: Pick<Stakeholder, 'name' | 'phone'>) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

// toLocaleString('en-US', { style: 'currency', currency }); falls back when the code is unknown.
export function currencyAmount(value: number, code?: string, fractionDigits?: number) {
  const digits =
    fractionDigits === undefined
      ? {}
      : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits };
  try {
    return value.toLocaleString('en-US', { style: 'currency', currency: code, ...digits });
  } catch {
    return `${code ?? ''} ${value.toLocaleString('en-US', { maximumFractionDigits: 2, ...digits })}`.trim();
  }
}

// MUI <DatePicker> keeps the time of the value it replaces when a day is picked; the mobile
// date picker answers with the start of the picked day.
export function keepTimeOf(picked: string | null, previous: string | null) {
  if (!picked || !previous) return picked;
  const time = dayjs(previous);
  return dayjs(picked)
    .hour(time.hour())
    .minute(time.minute())
    .second(time.second())
    .millisecond(time.millisecond())
    .toISOString();
}
