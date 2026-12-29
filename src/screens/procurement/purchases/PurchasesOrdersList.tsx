import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import {
  purchaseOrdersApi,
  type PurchaseOrder,
} from '../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProductsAccessGate from '../products/ProductsAccessGate';
import PurchaseBillingStatusSelector from './PurchaseBillingStatusSelector';
import PurchaseOrderActionTail from './PurchaseOrderActionTail';
import PurchasesOrderStatusSelector from './PurchasesOrderStatusSelector';
import PurchaseOrderListItem from './listItem/PurchaseOrderListItem';
import { purchaseOrderKeys } from './purchaseOrderQueries';

const t = dictionary.procurementExtra.purchases.list;

// Web queryParams besides keyword (JumboRqList adds page and limit).
type Filters = {
  status: string;
  billing_status: string;
  cost_center_ids: (number | string)[];
  from: string | null;
  to: string | null;
};

const INITIAL_FILTERS: Filters = {
  status: 'All',
  billing_status: 'All',
  cost_center_ids: [],
  from: null,
  to: null,
};

// Web page gates: the Procurement & Supply subscription, then any of these permissions.
const PAGE_PERMISSIONS = [
  PERMISSIONS.PURCHASES_READ,
  PERMISSIONS.PURCHASES_RECEIVE,
  PERMISSIONS.PURCHASES_CREATE,
  PERMISSIONS.PURCHASES_DELETE,
];

function PurchaseOrdersListContent() {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS);
  const [selectedCostCenters, setSelectedCostCenters] = useState<CostCenterOption[]>([]);
  const [notice, setNotice] = useState('');

  const multiCostCenters = (authOrganization?.costCenters?.length ?? 0) > 1;
  const deferGrnBilling = !!organization?.settings?.defer_grn_billing;

  return (
    <View style={styles.screen}>
      <ProsRqList<PurchaseOrder, Filters>
        title={t.title}
        queryKey={purchaseOrderKeys.list(organization?.id)}
        fetchPage={purchaseOrdersApi.list}
        filters={filters}
        // Web "Clear Filters" only resets the From / To dates.
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        pageSize={10}
        searchPlaceholder={t.searchPlaceholder}
        toolbar={
          <View style={styles.toolbar}>
            <View style={styles.selectors}>
              <View style={styles.flex}>
                <PurchasesOrderStatusSelector
                  value={filters.status}
                  onChange={(status) => setFilters((current) => ({ ...current, status }))}
                />
              </View>
              {deferGrnBilling ? (
                <View style={styles.flex}>
                  <PurchaseBillingStatusSelector
                    value={filters.billing_status}
                    onChange={(billing_status) =>
                      setFilters((current) => ({ ...current, billing_status }))
                    }
                  />
                </View>
              ) : null}
            </View>
            {multiCostCenters ? (
              <CostCenterMultiSelect
                label={t.costCenters}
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
              label={t.from}
              value={value.from}
              minDate={organization?.recording_start_date}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={t.to}
              value={value.to}
              minDate={value.from}
              onChange={(to) => onChange({ ...value, to })}
            />
          </View>
        )}
        actionTail={<PurchaseOrderActionTail onNotice={setNotice} />}
        renderItem={(order) => <PurchaseOrderListItem order={order} onNotice={setNotice} />}
        keyExtractor={(order) => String(order.id)}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

// Port of live-repo procurement/purchases/PurchasesOrdersList.jsx: the purchase orders list
// with its status, billing status, cost center and date filters, and the new order button.
export function PurchasesOrdersList() {
  return (
    <ProductsAccessGate permissions={PAGE_PERMISSIONS}>
      <PurchaseOrdersListContent />
    </ProductsAccessGate>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  toolbar: { gap: 4 },
  selectors: { flexDirection: 'row', gap: 8 },
  filters: { gap: 12 },
});
