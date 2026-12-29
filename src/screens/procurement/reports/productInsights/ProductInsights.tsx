import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, ProgressBar, Text } from 'react-native-paper';
import type { ProductStoreBalances } from '../../../../api/modules/procurement/inventoryConsumptions/services';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  productOptionLabel,
  useProductOptions,
  useStoreOptions,
} from '../../shared/useProcurementOptions';
import ClearableSelect from '../shared/ClearableSelect';
import ReportMultiSelect from '../shared/ReportMultiSelect';
import { onePerType, useUserCostCenters } from '../shared/reportOptions';

const dict = dictionary.procurement.reports.procurementReports.productInsights;
const extra = dictionary.procurementExtra.consumptionsReports.reports;

// Port of live-repo procurement/reports/productInsights/ProductInsights.jsx: a product's latest
// average cost, selling price, potential profit and its balance per store.
export default function ProductInsights() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useUserCostCenters();
  const productsQuery = useProductOptions();
  const storesQuery = useStoreOptions();
  const stores = storesQuery.data ?? [];

  // ===== Filters (web useForm defaultValues) =====
  const [product, setProduct] = useState<ProductOption | null>(null);
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('month').toISOString());
  // WEB-QUIRK: the To picker writes `from`, so `to` stays at the time the report opened, and
  // neither date reaches the balances request. The pickers still show what was picked.
  const [to] = useState(() => dayjs().toISOString());
  const [fromShown, setFromShown] = useState<string | null>(from);
  const [toShown, setToShown] = useState<string | null>(to);
  // Web preselects the only store and the only cost center; null until the user picks.
  const [storePick, setStorePick] = useState<number[] | null>(null);
  const [costCenterPick, setCostCenterPick] = useState<CostCenterOption[] | null>(null);
  const storeIds = storePick ?? (stores.length === 1 ? [stores[0].id] : []);
  const costCenters = costCenterPick ?? (userCostCenters.length === 1 ? userCostCenters : []);

  // ===== Balances query =====
  const balancesQuery = useQuery({
    queryKey: [
      'procurement',
      organization?.id,
      'reports',
      'productInsights',
      {
        product_id: product?.id,
        cost_center_ids: costCenters.map((cc) => cc.id),
        asOf: to,
        store_ids: storeIds,
      },
    ],
    queryFn: async () => {
      // Only fetch when the required params are valid (one cost center, at least one store).
      if (product?.id && to && storeIds.length > 0 && costCenters.length === 1) {
        const costCenter = costCenters[0];
        return (await productsApi.storeBalances({
          productId: product.id,
          costCenterId: costCenter.id,
          // WEB-QUIRK: the web BFF copies the query with searchParams.set(), so of several
          // storeIds[] only the last one reaches the backend. Send that same store.
          storeIds: storeIds.slice(-1),
          sales_outlet_id:
            costCenter.type === 'Sales Outlet' ? costCenter.cost_centerable_id : undefined,
        })) as ProductStoreBalances;
      }
      return null;
    },
  });
  const balances = balancesQuery.data;
  const stockBalances = balances?.stock_balances;
  const averageCost = stockBalances?.length
    ? stockBalances[stockBalances.length - 1].unit_cost || 0
    : 0;

  const [expanded, setExpanded] = useState(true);

  if (storesQuery.isLoading) return <ProgressBar indeterminate />;

  const pair = (label: string, value: string) => (
    <View style={styles.pair}>
      <Text style={[styles.bold, { color: palette.textPrimary }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: palette.textPrimary }]}>
        {product ? format(dict.titleWithProduct, { name: product.name }) : dict.titleDefault}
      </Text>

      <ClearableSelect
        label={extra.selectProduct}
        options={(productsQuery.data ?? []).map((option) => ({
          value: String(option.id),
          label: productOptionLabel(option),
        }))}
        value={product ? String(product.id) : ''}
        onChange={(option) =>
          setProduct(
            option
              ? ((productsQuery.data ?? []).find((item) => String(item.id) === option.value) ??
                  null)
              : null
          )
        }
      />
      <DateTimeInput
        label={dict.fromDate}
        value={fromShown}
        onChange={(value) => {
          setFromShown(value);
          setFrom(value);
        }}
        minDate={organization?.recording_start_date}
      />
      <DateTimeInput
        label={dict.toDate}
        value={toShown}
        onChange={(value) => {
          setToShown(value);
          setFrom(value);
        }}
        minDate={from}
      />
      {product?.type === 'Inventory' ? (
        <ReportMultiSelect
          label={dict.stores}
          options={stores.map((store) => ({ id: store.id, label: store.name }))}
          value={storeIds}
          onChange={setStorePick}
        />
      ) : null}
      <CostCenterMultiSelect
        label={dict.costCenters}
        value={costCenters}
        onChange={(value) => setCostCenterPick(onePerType(value))}
      />

      {balancesQuery.isLoading ? (
        <ProgressBar indeterminate style={styles.progress} />
      ) : (
        <View style={styles.results}>
          {stockBalances ? pair(dict.latestAverageCost, averageCost.toLocaleString()) : null}
          {balances?.selling_price
            ? pair(dict.latestSellingPrice, balances.selling_price.bottom_cap.toLocaleString())
            : null}
          {stockBalances && balances?.selling_price
            ? pair(
                dict.potentialProfit,
                (balances.selling_price.bottom_cap - averageCost).toLocaleString()
              )
            : null}

          {stockBalances && stockBalances.length > 0 ? (
            <View
              style={[
                styles.accordion,
                { backgroundColor: palette.paper, borderColor: palette.divider },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpanded((open) => !open)}
                style={styles.accordionHead}
              >
                <Text style={[styles.bold, styles.flex, { color: palette.textPrimary }]}>
                  {dict.stockAvailability}
                </Text>
                <Icon
                  source={expanded ? 'chevron-up' : 'chevron-down'}
                  size={22}
                  color={palette.textSecondary}
                />
              </Pressable>
              {expanded
                ? stockBalances.map((stockBalance, index) => (
                    <View
                      key={index}
                      style={[styles.balanceRow, { borderTopColor: palette.divider }]}
                    >
                      {pair(
                        dict.store,
                        stores.find((store) => store.id === stockBalance.store_id)?.name ?? ''
                      )}
                      {pair(dict.stockBalance, String(stockBalance.balance))}
                      {pair(dict.avgCost, averageCost.toLocaleString())}
                      {pair(dict.value, (stockBalance.balance * averageCost).toLocaleString())}
                    </View>
                  ))
                : null}
            </View>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  progress: { marginTop: 8 },
  results: { gap: 8, marginTop: 8 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bold: { fontFamily: fonts.bold },
  accordion: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, marginTop: 8 },
  accordionHead: { flexDirection: 'row', alignItems: 'center', padding: 12, minHeight: 48 },
  balanceRow: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 4 },
});
