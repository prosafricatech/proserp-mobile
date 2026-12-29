// Port of the page behind live-repo Fuel › Reports (fuelStation/reports/FuelStationReports.tsx;
// web has no page gate, the hub gates its tiles). The tiles and report dialogs are
// FuelReportsContent; route.params.report (web ?report=: dipping-report, tank-stock-report,
// tank-adjustments-report, fv-report, shifts-summary-report) opens one directly.

import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useEffect } from 'react';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import FuelReportsContent from './FuelReportsContent';

type Props = DrawerScreenProps<DrawerParamList, 'FuelReports'>;

export function FuelReports({ navigation, route }: Props) {
  // The link's report is handed to the hub, which opens it, then cleared so the same link opens
  // it again later: the drawer keeps this screen mounted.
  const report = route.params?.report;
  useEffect(() => {
    if (report) navigation.setParams({ report: undefined });
  }, [report, navigation]);

  return <FuelReportsContent report={report} />;
}
