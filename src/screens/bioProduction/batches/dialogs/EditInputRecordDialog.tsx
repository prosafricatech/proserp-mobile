// Port of live-repo bioProduction/batches/dialogs/EditInputRecordDialog.tsx: corrects a feed,
// medication or other input from the batch page by opening the daily record it belongs to in
// the same form Daily Records uses, so the stock, unit and quantity are checked the same way.
// Web wraps RoundForm in BioFarmProvider; contexts do not reach Paper portals, so the farm is
// loaded here and handed to RoundForm, which renders its own full-screen dialog.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { farmsApi } from '../../../../api/modules/bioProduction/farms/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../../components/common/ScreenState';
import { dictionary } from '../../../../i18n';
import { bioKeys } from '../../bioQueries';
import RoundForm from '../../rounds/RoundForm';
import { isUnavailableOffline } from '../../shared/bioReferenceQueries';

type Props = {
  recordId: number;
  farmId: number;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function EditInputRecordDialog({ recordId, farmId, onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const farmQuery = useQuery({
    queryKey: bioKeys.farms.detail(organizationId, farmId),
    queryFn: () => farmsApi.get(farmId),
    enabled: organizationId != null,
  });
  const farm = farmQuery.data;

  if (farm) {
    return (
      <RoundForm
        mode="feeding"
        farm={farm}
        item={{ id: recordId }}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  const unavailable = isUnavailableOffline(farmQuery);

  // Web shows the dialog with a progress bar until the farm is loaded.
  return (
    <FullScreenDialog
      title={dictionary.bioProduction.batches.dialogs.input.editTitle}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      loading={!unavailable && !farmQuery.isError}
    >
      {unavailable ? <EmptyState message={dictionary.offline.notAvailableOffline} /> : null}
      {farmQuery.isError ? (
        <ErrorState error={farmQuery.error} onRetry={() => farmQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}
