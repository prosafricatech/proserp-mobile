import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Appbar, Button } from 'react-native-paper';
import { grnsApi } from '../../../api/modules/procurement/grns/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useCurrencies } from '../../masters/currencies/currencyQueries';
import { grnHtml } from './grnHtml';
import GrnOnScreenPreview from './GrnOnScreenPreview';
import { grnKeys } from './grnQueries';

const docs = dictionary.processApproval.form.documents;
const t = dictionary.procurementExtra.grns.list;

type Props = {
  grnId: number;
  grnNo: string;
  onDismiss: () => void;
};

// Port of the DocumentDialog in live-repo GrnsListItemAction / PurchaseOrderGrnsItemAction:
// the on-screen GRN first, and the PDF button (web FileExportGrid exportPdf) switches to the
// PDF layout, which mobile shows in the document viewer with its share/export button.
export default function GrnDocumentDialog({ grnId, grnNo, onDismiss }: Props) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const currencies = useCurrencies();
  const baseCurrency = currencies.find((currency) => !!currency?.is_base);

  const grnQuery = useQuery({
    queryKey: grnKeys.details(organization?.id, grnId),
    queryFn: () => grnsApi.details(grnId),
  });
  const grn = grnQuery.data;

  return (
    <FullScreenDialog
      title={grn?.grnNo ?? grnNo}
      closeLabel={docs.close}
      onDismiss={onDismiss}
      loading={grnQuery.isPending}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!grn}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onDismiss}>
          {t.close}
        </Button>
      }
    >
      {grnQuery.isError ? (
        <ErrorState error={grnQuery.error} onRetry={() => void grnQuery.refetch()} />
      ) : null}
      {grn && organization ? (
        <GrnOnScreenPreview
          grn={grn}
          baseCurrency={baseCurrency}
          organization={organization}
          displayAmounts={checkOrganizationPermission([PERMISSIONS.ACCOUNTS_REPORTS])}
        />
      ) : null}

      {showPdf && grn && organization ? (
        <DocumentViewer
          title={grn.grnNo}
          fileName={grn.grnNo}
          html={grnHtml(
            grn,
            organization,
            baseCurrency,
            checkOrganizationPermission([
              PERMISSIONS.ACCOUNTS_REPORTS,
              PERMISSIONS.PURCHASES_CREATE,
            ])
          )}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}
