import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Switch, Text } from 'react-native-paper';
import {
  storeStockApi,
  type StockListItem as StockRow,
} from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ProsRqList from '../../../../components/list/ProsRqList';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import Notice, { type NoticeState } from '../shared/Notice';
import { storeStockKey } from '../shared/storeKeys';
import LowStockThresholds from './lowStockThresholds/LowStockThresholds';
import StockListItem from './StockListItem';
import StockReport from './StockReport';

type Filters = { include_children: boolean };

// Port of live-repo stores/[store_id]/storeStock/StoreStock.jsx: the active store's stock
// (10 per page, sub-stores included by default), with the low stock thresholds and the
// stock report beside the search.
export function StoreStock(_props: Record<string, never>) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { activeStore, mainStore } = useStoreProfile();
  const storeId = (activeStore?.id ?? mainStore?.id) as number;
  const [filters, setFilters] = useState<Filters>({ include_children: true });
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ message: '' });

  return (
    <>
      <ProsRqList<StockRow, Filters>
        title=""
        queryKey={storeStockKey(authOrganization?.organization.id, storeId)}
        fetchPage={(params) => storeStockApi.list({ ...params, id: storeId })}
        filters={filters}
        emptyFilters={{ include_children: true }}
        onFiltersChange={setFilters}
        pageSize={10}
        toolbar={
          <View style={styles.toolbar}>
            <View style={styles.switch}>
              <Switch
                value={filters.include_children}
                accessibilityLabel={
                  dictionary.procurement.reports.storeReports.stockMovementReport.includeSubstores
                }
                onValueChange={(value) => setFilters({ include_children: value })}
              />
              <Text style={{ color: palette.textPrimary }}>
                {dictionary.procurement.reports.storeReports.stockMovementReport.includeSubstores}
              </Text>
            </View>
            <LowStockThresholds />
            <IconButton
              icon="printer-outline"
              accessibilityLabel={dictionary.tooltips.stockReport}
              onPress={() => setReportOpen(true)}
            />
          </View>
        }
        renderItem={(productStock) => (
          <StockListItem productStock={productStock} onNotice={setNotice} />
        )}
        keyExtractor={(productStock) => String(productStock.id)}
      />
      {reportOpen ? <StockReport onClose={() => setReportOpen(false)} /> : null}
      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice({ message: '' })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  switch: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
