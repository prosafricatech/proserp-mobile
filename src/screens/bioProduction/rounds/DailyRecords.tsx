// Port of live-repo bioProduction/rounds/RoundRecords.tsx: its page gate (BIO_RECORDS_READ), one
// drawer screen per kind of daily record (web routes /bioProduction/rounds/<kind>). The page
// (farm picker, list and forms) is DailyRecordsContent. `outboxItemId` opens a record saved on
// the device for fixing (the pending-sync screen's "Fix").

import type { DrawerScreenProps } from '@react-navigation/drawer';
import React from 'react';
import type { RoundMode } from '../../../api/modules/bioProduction/types';
import { PERMISSIONS } from '../../../constants/permissions';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import BioGate from '../shared/BioGate';
import DailyRecordsContent from './DailyRecordsContent';

const READ = [PERMISSIONS.BIO_RECORDS_READ];

function DailyRecords({ mode, outboxItemId }: { mode: RoundMode; outboxItemId?: string }) {
  return (
    <BioGate anyOf={READ}>
      <DailyRecordsContent mode={mode} outboxItemId={outboxItemId} />
    </BioGate>
  );
}

export function BioFeedingRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioFeedingRecords'>) {
  return <DailyRecords mode="feeding" outboxItemId={route.params?.outboxItemId} />;
}

export function BioMortalityRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioMortalityRecords'>) {
  return <DailyRecords mode="mortality" outboxItemId={route.params?.outboxItemId} />;
}

export function BioWeightRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioWeightRecords'>) {
  return <DailyRecords mode="weighing" outboxItemId={route.params?.outboxItemId} />;
}

export function BioCostRecords({ route }: DrawerScreenProps<DrawerParamList, 'BioCostRecords'>) {
  return <DailyRecords mode="cost" outboxItemId={route.params?.outboxItemId} />;
}

export function BioHarvestRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioHarvestRecords'>) {
  return <DailyRecords mode="harvest" outboxItemId={route.params?.outboxItemId} />;
}

export function BioProduceRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioProduceRecords'>) {
  return <DailyRecords mode="produce" outboxItemId={route.params?.outboxItemId} />;
}

export function BioMeasurementRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioMeasurementRecords'>) {
  return <DailyRecords mode="measurement" outboxItemId={route.params?.outboxItemId} />;
}

export function BioActivityRecords({
  route,
}: DrawerScreenProps<DrawerParamList, 'BioActivityRecords'>) {
  return <DailyRecords mode="activity" outboxItemId={route.params?.outboxItemId} />;
}
