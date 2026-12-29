// Port of the DocumentDialog in live-repo fuelStation/dippings/DippingsItemAction.tsx: a
// dipping's document. Web loads the dipping (['showDippingDetails', { id }]), shows
// DippingsOnScreen and switches to DippingsPDF with its PDF button. Mobile shows dippingHtml in
// DocumentViewer, whose PDF button shares the PDF layout. Web names the PDF after the dipping's
// remarks; without remarks mobile uses the dipping number.
// Web also reads the active station and the product options here, but neither document uses them.

import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { dippingsApi } from '../../../api/modules/fuelStations/dippings/services';
import type { Dipping } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { fuelKeys } from '../fuelQueries';
import { isUnavailableOffline } from '../shared/fuelReferenceQueries';
import { dippingHtml } from './dippingHtml';

const text = dictionary.fuelStations.dippings;
const documents = dictionary.processApproval.form.documents;

type Props = {
  /** The list row; the document loads the dipping with its readings. */
  dipping: Dipping;
  onClose: () => void;
};

export default function DippingDocument({ dipping, onClose }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  const detail = useQuery({
    queryKey: fuelKeys.dippings.detail(organization?.id, dipping.id),
    queryFn: () => dippingsApi.show(dipping.id),
  });

  const html = useMemo(
    () =>
      detail.data && organization
        ? dippingHtml({ dipping: detail.data, organization, text, palette, isDark })
        : null,
    [detail.data, organization, palette, isDark]
  );

  const dippingNo = String(dipping.dipping_no ?? '');
  const title = dippingNo || text.document.title;

  // Offline with nothing loaded, or the dipping could not be loaded: DocumentViewer would spin.
  if (isUnavailableOffline(detail) || (detail.isError && !detail.data)) {
    return (
      <FullScreenDialog title={title} closeLabel={documents.close} onDismiss={onClose}>
        {detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        ) : (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        )}
      </FullScreenDialog>
    );
  }

  return (
    <DocumentViewer
      title={title}
      fileName={detail.data?.remarks || dippingNo || text.document.title}
      html={html}
      onDismiss={onClose}
    />
  );
}
