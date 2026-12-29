// Port of live-repo bioProduction/reports/BioReports.tsx: its page gate (BIO_REPORTS_READ). The
// report tiles and viewer are BioReportsContent; route.params.report (web ?report=<id>) opens
// one directly, as the unit groups' "Cost by group" button does.

import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useEffect } from 'react';
import { PERMISSIONS } from '../../../constants/permissions';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import BioGate from '../shared/BioGate';
import BioReportsContent from './BioReportsContent';

const READ = [PERMISSIONS.BIO_REPORTS_READ];

type Props = DrawerScreenProps<DrawerParamList, 'BioReports'>;

export function BioReports({ navigation, route }: Props) {
  // The link's report is handed to the tiles, which open it, then cleared so the same link
  // opens it again later: the drawer keeps this screen mounted.
  const report = route.params?.report;
  useEffect(() => {
    if (report) navigation.setParams({ report: undefined });
  }, [report, navigation]);

  return (
    <BioGate anyOf={READ}>
      <BioReportsContent report={report} />
    </BioGate>
  );
}
