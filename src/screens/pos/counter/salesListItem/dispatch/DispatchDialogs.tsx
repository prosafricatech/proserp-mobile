import { useQuery } from '@tanstack/react-query';
import React from 'react';
import type { UserOutlet } from '../../../../../api/modules/pos/counter/types';
import {
  posDeliveryNotesApi,
  type SaleDeliveryNote,
} from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { useSaleDetails } from '../../counterQueries';
import UnauthorizedDialog from '../../UnauthorizedDialog';
import { deliveryKeys } from './deliveryQueries';
import SalesDispatchForm from './SalesDispatchForm';

const t = dictionary.pos.forms.counter.dispatch;

type DialogProps = {
  outlet: UserOutlet | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of the DispatchDialog of live-repo pos/counter/salesListItem/SalesListItemTabs.tsx.
// Web gates the dialog with Sales:Dispatch, even when the button showed for
// Sales:DispatchNotFullyPaid alone (the user then sees the unauthorized message).
export function DispatchDialog({ sale, ...props }: DialogProps & { sale: SalesOrder }) {
  const { checkOrganizationPermission } = useAuth();
  if (!checkOrganizationPermission(PERMISSIONS.SALES_DISPATCH)) {
    return <UnauthorizedDialog onDismiss={props.onClose} />;
  }
  return <DispatchSaleDialog sale={sale} {...props} />;
}

// Web ['sale', { id }] → posServices.saleDetails, then SalesDispatchForm with the sale.
function DispatchSaleDialog({
  sale,
  outlet,
  onClose,
  onNotice,
}: DialogProps & { sale: SalesOrder }) {
  const saleQuery = useSaleDetails(Number(sale.id));

  if (!saleQuery.isFetchedAfterMount || !saleQuery.data) {
    return (
      <FullScreenDialog
        title={format(t.title.new, { saleNo: sale.saleNo })}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        loading={!saleQuery.isFetchedAfterMount}
      >
        <ErrorState error={saleQuery.error} onRetry={() => void saleQuery.refetch()} />
      </FullScreenDialog>
    );
  }

  return (
    <SalesDispatchForm
      sale={saleQuery.data}
      outlet={outlet}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}

// Port of the EditDeliveryNote of live-repo SaleDeliveryNotesItemAction.tsx:
// ['deliveryNote', { id }] → posServices.deliveryNoteDetails, then SalesDispatchForm with it.
export function EditDeliveryNote({
  deliveryNote,
  outlet,
  onClose,
  onNotice,
}: DialogProps & { deliveryNote: SaleDeliveryNote }) {
  const { authOrganization } = useAuth();
  const detailsQuery = useQuery({
    queryKey: deliveryKeys.deliveryNote(authOrganization?.organization.id, deliveryNote.id),
    queryFn: () => posDeliveryNotesApi.show(deliveryNote.id),
    staleTime: 0,
  });

  if (!detailsQuery.isFetchedAfterMount || !detailsQuery.data) {
    return (
      <FullScreenDialog
        title={format(t.title.edit, { deliveryNo: deliveryNote.deliveryNo })}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        loading={!detailsQuery.isFetchedAfterMount}
      >
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      </FullScreenDialog>
    );
  }

  return (
    <SalesDispatchForm
      deliveryData={detailsQuery.data}
      outlet={outlet}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}
