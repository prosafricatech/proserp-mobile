import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, IconButton, Text } from 'react-native-paper';
import type { RelatableTransaction } from '../../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import RelatableDetailsDialog, { type RelatableKind } from './RelatableDetailsDialog';

// Port of the eye buttons that open FetchRelatableDetails in live-repo processApproval: one per
// related line in RequisitionsOnScreen and listItem/tabs/ApprovalOnScreen, one per ledger line in
// requisitions/form/RequisitionLedgerItemRow and listItem/tabs/form/ApprovalRequisitionLedgerItem.

const t = dictionary.processApproval.form.approvalItem;

// ApprovalRequisitionLedgerItem's tooltips. RequisitionsOnScreen and ApprovalOnScreen hardcode
// "View Purchase Order", "View Bill" and "View Certificate" in English.
export const viewRelatableLabel: Record<RelatableKind, string> = {
  order: t.viewOrder,
  certificate: t.viewCertificate,
  bill: t.viewBill,
};

type Relatable = Pick<
  RelatableTransaction,
  'id' | 'order_date' | 'certificate_date' | 'certificateNo' | 'invoiceNo'
>;

// Web FetchRelatableDetails: an order_date means a purchase order, then the certificate field
// (RequisitionsOnScreen tests certificate_date; ApprovalOnScreen and ApprovalRequisitionLedgerItem
// certificateNo), then an invoiceNo means a bill.
export function relatableKind(
  relatable: Relatable,
  certificateField: 'certificate_date' | 'certificateNo'
): RelatableKind | null {
  if (relatable.order_date) return 'order';
  if (relatable[certificateField]) return 'certificate';
  if (relatable.invoiceNo) return 'bill';
  return null;
}

// RequisitionLedgerItemRow decides by the line's relatable_type instead.
export function relatableKindOfType(type?: string | null): RelatableKind | null {
  if (type === 'purchase') return 'order';
  if (type === 'subcontract_certificate') return 'certificate';
  if (type === 'bill') return 'bill';
  return null;
}

export type RelatedDocument = { kind: RelatableKind; id: number; label: string };

// The documents a requisition or approval's lines relate to. A line shows its relatableNo, or
// the certificate date when it has none. Several lines can point at the same document; it is
// listed once.
export function relatedDocuments(
  lines: { relatableNo?: string; relatable?: Relatable | null }[] | undefined,
  certificateField: 'certificate_date' | 'certificateNo'
): RelatedDocument[] {
  const seen = new Set<string>();
  return (lines ?? []).flatMap((line) => {
    const relatable = line.relatable;
    const kind = relatable ? relatableKind(relatable, certificateField) : null;
    if (!relatable || !kind || seen.has(`${kind}-${relatable.id}`)) return [];
    seen.add(`${kind}-${relatable.id}`);
    return [
      {
        kind,
        id: relatable.id,
        label: line.relatableNo || readableDate(relatable.certificate_date, false),
      },
    ];
  });
}

// The eye button of a ledger line (requisition form and approval form).
export function RelatableViewButton({
  kind,
  id,
  accessibilityLabel,
}: {
  kind: RelatableKind;
  id: number;
  accessibilityLabel: string;
}) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="eye-outline"
        size={18}
        iconColor={palette.primary}
        accessibilityLabel={accessibilityLabel}
        onPress={() => setOpen(true)}
        style={styles.button}
      />
      {open ? <RelatableDetailsDialog kind={kind} id={id} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// The requisition and approval documents are HTML on mobile, so their lines' related documents
// sit in a bar above the document (the DocumentViewer toolbar), one chip each.
export function RelatedDocumentsBar({ documents }: { documents: RelatedDocument[] }) {
  const { palette } = useAppTheme();
  const [opened, setOpened] = useState<RelatedDocument | null>(null);
  if (!documents.length) return null;

  return (
    <View style={[styles.bar, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
        {dictionary.tooltips.relatedTo}
      </Text>
      {documents.map((related) => (
        <Chip
          key={`${related.kind}-${related.id}`}
          compact
          mode="outlined"
          icon="eye-outline"
          accessibilityLabel={related.label}
          accessibilityHint={viewRelatableLabel[related.kind]}
          onPress={() => setOpened(related)}
        >
          {related.label}
        </Chip>
      ))}
      {opened ? (
        <RelatableDetailsDialog kind={opened.kind} id={opened.id} onClose={() => setOpened(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0 },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
});
