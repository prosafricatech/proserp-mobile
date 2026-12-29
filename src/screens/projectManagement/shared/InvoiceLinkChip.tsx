import React from 'react';
import { dictionary, format } from '../../../i18n';
import { navigationRef } from '../../../navigation/navigationRef';
import ToneChip from './ToneChip';

const t = dictionary.projectManagement.core.invoiceLink;

export type InvoiceLinkChipProps = {
  // 'customer' opens Accounts > Customer Invoices, 'supplier' opens Accounts > Supplier Bills.
  kind: 'customer' | 'supplier';
  // The generated invoice / bill number (INV/…, BILL/…), when the organization generates them.
  documentNo?: string | null;
  // The label of an invoiced claim / certificate without a generated document.
  fallbackLabel?: string;
  // Web's tooltip; on mobile it is the chip's accessibility label.
  tooltip: string;
  // Runs before navigating, so a dialog holding the chip can close itself first.
  onNavigate?: () => void;
};

// Port of live-repo projectManagement/InvoiceLinkChip.tsx: the "Invoiced" badge of a project
// payment claim / subcontract certificate. With a generated document it shows the document
// number and opens the matching Accounts list with that number as the search.
// It navigates through navigationRef, so it also works inside dialogs (Portals). The list puts
// the number in its search box (ProsRqList initialSearch), like web's ?search=.
export default function InvoiceLinkChip({
  kind,
  documentNo,
  fallbackLabel = t.invoiced,
  tooltip,
  onNavigate,
}: InvoiceLinkChipProps) {
  if (!documentNo) {
    return <ToneChip label={fallbackLabel} tone="success" accessibilityLabel={tooltip} />;
  }

  const openDocument = () => {
    if (!navigationRef.isReady()) return;
    onNavigate?.();
    navigationRef.navigate('App', {
      screen: kind === 'customer' ? 'CustomerInvoices' : 'SupplierBills',
      params: { search: documentNo },
    });
  };

  return (
    <ToneChip
      label={documentNo}
      tone="success"
      onPress={openDocument}
      accessibilityLabel={format(t.openDocument, { tooltip, documentNo })}
    />
  );
}
