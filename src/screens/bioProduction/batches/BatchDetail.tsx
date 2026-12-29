// Port of live-repo bioProduction/batches/BatchDetail.tsx: its page gate (BIO_BATCHES_READ).
// Web route /bioProduction/batches/[id]; mobile BioBatchDetail { id }, opened from the batches
// list, the dashboard alerts and after a batch is created. The page is BatchDetailContent.

import type { DrawerScreenProps } from '@react-navigation/drawer';
import React from 'react';
import { PERMISSIONS } from '../../../constants/permissions';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import BioGate from '../shared/BioGate';
import BatchDetailContent from './BatchDetailContent';

const READ = [PERMISSIONS.BIO_BATCHES_READ];

type Props = DrawerScreenProps<DrawerParamList, 'BioBatchDetail'>;

export function BioBatchDetail({ route }: Props) {
  return (
    <BioGate anyOf={READ}>
      <BatchDetailContent batchId={route.params.id} />
    </BioGate>
  );
}
