import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import {
  customerInvoicesApi,
  type CustomerInvoice,
} from '../../../api/modules/accounts/customerInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import CustomerInvoiceListItem from './CustomerInvoiceListItem';
import { customerInvoiceKeys } from './customerInvoiceQueries';
import CustomerInvoicesActionTail from './CustomerInvoicesActionTail';

const t = dictionary.accountsExtra.billsInvoices.customerInvoices;
const common = dictionary.accountsExtra.billsInvoices.common;

// Web queryParams besides keyword (JumboRqList adds page and limit).
type Filters = {
  source: string;
  from: string | null;
  to: string | null;
};

const INITIAL_FILTERS: Filters = { source: '', from: null, to: null };

// Indented entries (web MenuItem pl: 4) sit under "Customer Invoices" in the type list.
const INDENT = '\u2003';

function CustomerInvoicesContent({ search }: { search?: string }) {
  const { authOrganization, organizationHasSubscribed } = useAuth();
  const organization = authOrganization?.organization;
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [notice, setNotice] = useState('');

  // Organizations running Fuel Stations also get Fuel Voucher invoices in this list: a type
  // filter is always on show for them, and picking Fuel Voucher Invoices offers a + to raise one.
  const hasFuelStations = organizationHasSubscribed(MODULES.FUEL_STATION);
  const hasPointOfSale = organizationHasSubscribed(MODULES.POINT_OF_SALE);
  const hasProjectManagement = organizationHasSubscribed(MODULES.PROJECT_MANAGEMENT);

  // Only offer the invoice types this organization can actually have: Sales invoices come from
  // Point of Sale, IPC invoices from Project Management. "Customer Invoices" (both together) is
  // only worth a separate entry next to Fuel Voucher Invoices.
  const groupCustomerInvoices = hasFuelStations && (hasPointOfSale || hasProjectManagement);
  const invoiceTypeOptions = useMemo(
    () => [
      { value: '', label: t.types.all },
      ...(groupCustomerInvoices
        ? [{ value: 'customer_invoice', label: t.types.customerInvoices }]
        : []),
      ...(hasPointOfSale
        ? [{ value: 'sale', label: `${groupCustomerInvoices ? INDENT : ''}${t.types.sales}` }]
        : []),
      ...(hasProjectManagement
        ? [
            {
              value: 'project_claim',
              label: `${groupCustomerInvoices ? INDENT : ''}${t.types.projectClaims}`,
            },
          ]
        : []),
      ...(hasFuelStations ? [{ value: 'fuel_voucher', label: t.types.fuelVouchers }] : []),
    ],
    [groupCustomerInvoices, hasPointOfSale, hasProjectManagement, hasFuelStations]
  );

  return (
    <View style={styles.screen}>
      <ProsRqList<CustomerInvoice, Filters>
        title={menuLabel('customerInvoices', language)}
        queryKey={customerInvoiceKeys.list(organization?.id)}
        fetchPage={customerInvoicesApi.list}
        filters={filters}
        // Web "Clear Filters" resets the From / To dates and the invoice type.
        emptyFilters={{ ...filters, from: null, to: null, source: '' }}
        onFiltersChange={setFilters}
        // Web JumboRqList itemsPerPage.
        pageSize={10}
        searchPlaceholder={t.searchPlaceholder}
        initialSearch={search}
        toolbar={
          // Nothing to choose between when "All" is the only type.
          invoiceTypeOptions.length > 1 ? (
            <SelectInput
              label={t.invoiceType}
              options={invoiceTypeOptions}
              value={filters.source}
              onChange={(option) => setFilters((current) => ({ ...current, source: option.value }))}
            />
          ) : undefined
        }
        // Web's toggled From / To pickers and "Filter Dates" button.
        filterContent={(value, onChange) => (
          <View style={styles.filters}>
            <DateTimeInput
              label={common.from}
              value={value.from}
              minDate={organization?.recording_start_date}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={common.to}
              value={value.to}
              minDate={value.from}
              onChange={(to) => onChange({ ...value, to })}
            />
          </View>
        )}
        actionTail={<CustomerInvoicesActionTail source={filters.source} />}
        renderItem={(invoice) => <CustomerInvoiceListItem invoice={invoice} onNotice={setNotice} />}
        // Fuel Voucher invoices are a separate record, so ids repeat across kinds.
        keyExtractor={(invoice) => invoice.list_key ?? `${invoice.kind}-${invoice.id}`}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

// Port of live-repo accounts/customerInvoices/CustomerInvoices.tsx: the Customer Invoices list
// (Sales, Project Payment Claim and Fuel Voucher invoices) with its type and date filters.
export function CustomerInvoices({
  navigation,
  route,
}: DrawerScreenProps<DrawerParamList, 'CustomerInvoices'>) {
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  // A link's search (web ?search=, e.g. a project invoice chip) is handed to the list, then
  // cleared so the same link applies again later: the drawer keeps this screen mounted.
  const search = route.params?.search;
  useEffect(() => {
    if (search) navigation.setParams({ search: undefined });
  }, [search, navigation]);

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={MODULES.ACCOUNTS_AND_FINANCE}
      />
    );
  }

  if (!checkOrganizationPermission([PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ])) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return <CustomerInvoicesContent search={search} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  filters: { gap: 12 },
});
