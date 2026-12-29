// Port of live-repo fuelStation/reports/FuelStationReports.tsx: the report tiles and the open
// report. Tank Stock and Tank Adjustments are only offered to organizations that run Fuel Stations
// and to users with a stock or fuel station reports permission. `report` (web ?report=<id>)
// opens that report straight away when the user may see it; FuelReports.tsx then clears the param
// so the same link works again. Web has no page gate.

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DippingReport from './dippingReport/DippingReport';
import FuelVouchersReport from './fuelVouchersReport/FuelVouchersReport';
import ShiftsSummaryReport from './shiftsSummaryReport/ShiftsSummaryReport';
import TankAdjustmentsReport from './tankAdjustmentsReport/TankAdjustmentsReport';
import TankStockReport from './tankStockReport/TankStockReport';

const t = dictionary.fuelStations.reports;

type ReportComponent = React.ComponentType<{ onClose: () => void }>;

type FuelReport = {
  /** Web's ?report= value. */
  id: string;
  label: string;
  /** Web's Font Awesome icon as a Material Community icon. */
  icon: string;
  /** Tank Stock and Tank Adjustments: the Fuel Station subscription and a reports permission. */
  stockOrFuelReports: boolean;
  Component: ReportComponent;
};

const REPORTS: FuelReport[] = [
  {
    id: 'dipping-report',
    label: t.dippingReport,
    icon: 'table', // faTableCells
    stockOrFuelReports: false,
    Component: DippingReport,
  },
  {
    id: 'tank-stock-report',
    label: t.tankStockReport,
    icon: 'chart-bar', // faChartColumn
    stockOrFuelReports: true,
    Component: TankStockReport,
  },
  {
    id: 'tank-adjustments-report',
    label: t.tankAdjustmentsReport,
    icon: 'tune', // faSliders
    stockOrFuelReports: true,
    Component: TankAdjustmentsReport,
  },
  {
    id: 'fv-report',
    label: t.fvReport,
    icon: 'receipt', // faReceipt
    stockOrFuelReports: false,
    Component: FuelVouchersReport,
  },
  {
    id: 'shifts-summary-report',
    label: t.shiftsSummaryReport,
    icon: 'history', // faClockRotateLeft
    stockOrFuelReports: false,
    Component: ShiftsSummaryReport,
  },
];

export type FuelReportsContentProps = {
  report?: string;
};

export default function FuelReportsContent({ report }: FuelReportsContentProps) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();

  // ===== Tile gates =====
  const hasStockOrFuelReportsAccess =
    organizationHasSubscribed(MODULES.FUEL_STATION) &&
    checkOrganizationPermission([PERMISSIONS.STORES_REPORTS, PERMISSIONS.FUEL_STATIONS_REPORTS]);
  const available = REPORTS.filter(
    (item) => hasStockOrFuelReportsAccess || !item.stockOrFuelReports
  );

  const [open, setOpen] = useState<FuelReport | null>(null);

  // A link such as { report: 'fv-report' } opens that report once (web: an effect on the search
  // params). Adjusted while rendering, as the param changes.
  const [handledReport, setHandledReport] = useState<string | undefined>(undefined);
  if (report !== handledReport) {
    setHandledReport(report);
    const wanted = available.find((item) => item.id === report);
    if (wanted) setOpen(wanted);
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.title}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <View style={styles.grid}>
            {available.map((item) => (
              <View key={item.id} style={styles.tile}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => setOpen(item)}
                  style={({ pressed }) => [
                    styles.tilePress,
                    { backgroundColor: pressed ? `${palette.primary}14` : 'transparent' },
                  ]}
                >
                  <Icon source={item.icon} size={48} color={palette.textPrimary} />
                  <Text style={[styles.tileTitle, { color: palette.textPrimary }]}>
                    {item.label}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {open ? <open.Component key={open.id} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: '50%' },
  tilePress: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    minHeight: 120,
  },
  tileTitle: { textAlign: 'center' },
});
