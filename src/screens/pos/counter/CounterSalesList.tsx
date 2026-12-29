import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Portal, Snackbar, Text } from 'react-native-paper';
import { posCounterApi } from '../../../api/modules/pos/counter/services';
import type { Counter } from '../../../api/modules/pos/counter/types';
import type { SalesOrder } from '../../../api/modules/pos/sales/types';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import CounterSalesStatusSelector from './CounterSalesStatusSelector';
import { useCounter } from './CounterProvider';
import { counterKeys } from './counterQueries';
import { ProductSalesReportDialog } from './ProductSalesReportDialog';
import CounterSalesListItem from './salesListItem/CounterSalesListItem';

const t = dictionary.posExtra.counter.list;
const tips = dictionary.tooltips;

// Web queryParams besides keyword/page/limit. From/To are sent only once applied.
type Filters = { status: string; from: string | null; to: string | null };
const initialFilters: Filters = { status: 'All', from: null, to: null };

// Web RqList: the paginated sales of one counter with its toolbar (dates, product sales
// report, status, search). The date pickers live in the filter sheet: Apply is web's
// "Filter Dates" button and Clear is web's "Clear Filters".
function CounterSalesRqList({ activeCounter }: { activeCounter: Counter }) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [openProductSalesReport, setOpenProductSalesReport] = useState(false);
  const [notice, setNotice] = useState('');

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    posCounterApi.counterSales(activeCounter.id, params);

  return (
    <>
      <ProsRqList<SalesOrder, Filters>
        title=""
        queryKey={[...counterKeys.counterSales(organization?.id), activeCounter.id]}
        fetchPage={fetchPage}
        filters={filters}
        // Web "Clear Filters" only clears the dates; the status stays.
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        filterContent={(value, onChange) => (
          <>
            <DateTimeInput
              label={t.from}
              value={value.from}
              minDate={organization?.recording_start_date ?? null}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={t.to}
              value={value.to}
              minDate={value.from}
              onChange={(to) => onChange({ ...value, to })}
            />
          </>
        )}
        toolbar={
          <View style={styles.toolbar}>
            <CounterSalesStatusSelector
              value={filters.status}
              onChange={(status) => setFilters((current) => ({ ...current, status }))}
            />
            {checkOrganizationPermission(PERMISSIONS.SALES_REPORTS) ? (
              <IconButton
                icon="chart-box-outline"
                mode="outlined"
                accessibilityLabel={tips.productSalesReport}
                onPress={() => setOpenProductSalesReport(true)}
              />
            ) : null}
          </View>
        }
        renderItem={(sale) => <CounterSalesListItem sale={sale} onNotice={setNotice} />}
        keyExtractor={(sale) => String(sale.id)}
        pageSize={10}
      />

      {openProductSalesReport ? (
        <ProductSalesReportDialog onClose={() => setOpenProductSalesReport(false)} />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

// Port of live-repo pos/counter/CounterSalesList.tsx. Web remounts the list whenever the
// counter changes (its 5 ms progress flash), which resets search and filters; the key does
// the same here.
export default function CounterSalesList() {
  const { palette } = useAppTheme();
  const { activeCounter } = useCounter();

  if (!activeCounter) {
    return (
      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={{ color: palette.textPrimary }}>{t.selectCounter}</Text>
      </View>
    );
  }

  return <CounterSalesRqList key={String(activeCounter.id)} activeCounter={activeCounter} />;
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, margin: 16 },
});
