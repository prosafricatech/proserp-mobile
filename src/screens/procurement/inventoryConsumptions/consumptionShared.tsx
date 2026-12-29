import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { createContext, useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import type { ConsumptionFilters } from '../../../api/modules/procurement/inventoryConsumptions/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.procurementExtra.consumptionsReports.consumptions;

// Query keys for the consumption screens: ['procurement', organizationId, 'inventoryConsumptions', …].
export function useConsumptionKeys() {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const all = ['procurement', organizationId, 'inventoryConsumptions'] as const;
  return {
    all,
    list: (storeId?: number | null) => [...all, 'list', { storeId: storeId ?? null }] as const,
    detail: (id: number) => [...all, 'detail', id] as const,
    productionBatches: (filters: Record<string, unknown>) =>
      [...all, 'productionBatches', filters] as const,
    balances: (params: Record<string, unknown>) => [...all, 'balances', params] as const,
  };
}

// After a consumption is saved or deleted: its lists and details, and the store screens whose
// stock it changes.
export function useInvalidateConsumptions() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  return () => {
    void queryClient.invalidateQueries({
      queryKey: ['procurement', organizationId, 'inventoryConsumptions'],
    });
    void queryClient.invalidateQueries({ queryKey: ['procurement', organizationId, 'stores'] });
  };
}

// WEB-QUIRK: web compares the ISO strings, not the dates (consumption_date >=
// dayjs().startOf('date').toISOString()); kept so the same rows offer Edit / Delete.
export const isFromToday = (consumptionDate: string) =>
  consumptionDate >= dayjs().startOf('date').toISOString();

export const emptyConsumptionFilters: ConsumptionFilters = { from: null, to: null };

// Web's From / To DateTimePickers in the list toolbar; applied with the filter sheet's Apply.
export function ConsumptionDateFilters({
  value,
  onChange,
}: {
  value: ConsumptionFilters;
  onChange: (next: ConsumptionFilters) => void;
}) {
  const { authOrganization } = useAuth();
  return (
    <View style={styles.filters}>
      <DateTimeInput
        label={t.from}
        value={value.from}
        onChange={(from) => onChange({ ...value, from })}
        minDate={authOrganization?.organization.recording_start_date}
      />
      <DateTimeInput
        label={t.to}
        value={value.to}
        onChange={(to) => onChange({ ...value, to })}
        minDate={value.from}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 12 },
});

// ---------- Screen notice ----------
// Web enqueueSnackbar is app-wide. Row actions and the create button report through this
// screen-level snackbar, so a "deleted" message stays after the list refresh removes the row.
export type ConsumptionNotice = { message: string; isError?: boolean };

const NoticeContext = createContext<(notice: ConsumptionNotice) => void>(() => undefined);

export function ConsumptionNoticeProvider({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();
  const [notice, setNotice] = useState<ConsumptionNotice>({ message: '' });

  return (
    <NoticeContext.Provider value={setNotice}>
      {children}
      <Portal>
        <Snackbar
          visible={!!notice.message}
          onDismiss={() => setNotice({ message: '' })}
          duration={3000}
          style={notice.isError ? { backgroundColor: palette.error } : undefined}
        >
          {notice.message}
        </Snackbar>
      </Portal>
    </NoticeContext.Provider>
  );
}

export const useConsumptionNotice = () => useContext(NoticeContext);
