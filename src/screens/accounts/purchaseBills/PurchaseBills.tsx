import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import {
  purchaseBillsApi,
  type PurchaseBill,
} from '../../../api/modules/procurement/purchaseBills/services';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { purchaseBillKeys } from '../../procurement/grns/grnQueries';
import PurchaseBillListItem from './PurchaseBillListItem';
import PurchaseBillPaymentStatusSelector from './PurchaseBillPaymentStatusSelector';

const t = dictionary.accountsExtra.billsInvoices.supplierBills;
const common = dictionary.accountsExtra.billsInvoices.common;

// Web queryParams besides keyword (JumboRqList adds page and limit).
type Filters = {
  status: string;
  cost_center_ids: (number | string)[];
  from: string | null;
  to: string | null;
};

const INITIAL_FILTERS: Filters = { status: 'All', cost_center_ids: [], from: null, to: null };

function PurchaseBillsContent({ search }: { search?: string }) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [selectedCostCenters, setSelectedCostCenters] = useState<CostCenterOption[]>([]);
  const [notice, setNotice] = useState('');

  const multiCostCenters = (authOrganization?.costCenters?.length || 0) > 1;

  return (
    <View style={styles.screen}>
      <ProsRqList<PurchaseBill, Filters>
        title={menuLabel('supplierBills', language)}
        queryKey={[...purchaseBillKeys.all(organization?.id), 'list']}
        fetchPage={purchaseBillsApi.list}
        filters={filters}
        // Web "Clear Filters" only resets the From / To dates.
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        // Web JumboRqList itemsPerPage.
        pageSize={10}
        initialSearch={search}
        toolbar={
          <View style={styles.toolbar}>
            <PurchaseBillPaymentStatusSelector
              value={filters.status}
              onChange={(status) => setFilters((current) => ({ ...current, status }))}
            />
            {multiCostCenters ? (
              <CostCenterMultiSelect
                label={dictionary.tooltips.costCenters}
                value={selectedCostCenters}
                onChange={(costCenters) => {
                  setSelectedCostCenters(costCenters);
                  setFilters((current) => ({
                    ...current,
                    cost_center_ids: costCenters.map((costCenter) => costCenter.id),
                  }));
                }}
              />
            ) : null}
          </View>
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
        renderItem={(purchaseBill) => (
          <PurchaseBillListItem purchaseBill={purchaseBill} onNotice={setNotice} />
        )}
        keyExtractor={(purchaseBill) => String(purchaseBill.id)}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

// Port of live-repo accounts/purchaseBills/PurchaseBills.tsx: the Supplier Bills list with its
// payment status, cost center and date filters.
export function PurchaseBills({
  navigation,
  route,
}: DrawerScreenProps<DrawerParamList, 'SupplierBills'>) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const settings = authOrganization?.organization?.settings;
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

  if (
    !checkOrganizationPermission([
      PERMISSIONS.SUPPLIER_BILLS_READ,
      PERMISSIONS.SUPPLIER_BILLS_CREATE,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  if (!settings?.defer_grn_billing && !settings?.generate_invoices_for_project_certificates) {
    return (
      <View style={[styles.notEnabled, { backgroundColor: palette.background }]}>
        <Text variant="bodyLarge" style={{ color: palette.textSecondary }}>
          {t.notEnabled}
        </Text>
      </View>
    );
  }

  return <PurchaseBillsContent search={search} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { gap: 4 },
  filters: { gap: 12 },
  notEnabled: { flex: 1, padding: 16 },
});
