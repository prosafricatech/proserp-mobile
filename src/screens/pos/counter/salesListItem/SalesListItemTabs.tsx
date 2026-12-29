import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Divider, IconButton } from 'react-native-paper';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import UnauthorizedDialog from '../UnauthorizedDialog';
import { SaleReceipts } from './receipt/SaleReceipts';
import { SaleAdjustments } from './SaleAdjustments';
import { SaleDeliveryNotes } from './SaleDeliveryNotes';
import { SaleDispatchReportDialog } from './saleDispatchReport/SaleDispatchReportDialog';
import { SaleInvoices } from './SaleInvoices';

const t = dictionary.posExtra.counter;

export type SaleTabKey = 'dispatches' | 'receipts' | 'invoices' | 'adjustments';

type Props = {
  sale: SalesOrder;
  expanded: boolean;
  activeTab: SaleTabKey | null;
  onTabChange: (tab: SaleTabKey) => void;
};

// Port of live-repo pos/counter/salesListItem/SalesListItemTabs.tsx. It decides which tabs a
// sale has, with web's rules, and opens the dispatch report. Each tab component owns its own
// create button (dispatch, receipt, invoice), dialog and gates.
export default function SalesListItemTabs({ sale, expanded, activeTab, onTabChange }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [openDispatchReport, setOpenDispatchReport] = useState(false);

  const accountsPersonnel = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_MASTERS_READ,
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE,
  ]);
  const createReceipts =
    accountsPersonnel || checkOrganizationPermission([PERMISSIONS.RECEIPTS_CREATE]);

  if (sale?.status?.toLowerCase() === 'pending') return null;

  const showReceipts =
    createReceipts &&
    !sale.vfd_receipt &&
    (!sale.is_instant_sale || sale.payment_method === 'On Account');
  const showInvoices =
    accountsPersonnel && !sale.vfd_receipt && (!!sale.is_invoiceable || !!sale.is_invoiced);
  // WEB-QUIRK: the Adjustments tab ignores vfd_receipt but its content requires it to be empty,
  // so a VFD-posted, invoiced sale shows an empty Adjustments tab (kept as on web).
  const showAdjustments = accountsPersonnel && !!sale.is_invoiced;

  // Web numbers the tabs by position; mobile names them, which selects the same content.
  const tabs: { key: SaleTabKey; label: string }[] = [
    ...(!sale.is_instant_sale ? [{ key: 'dispatches' as const, label: t.tabs.dispatches }] : []),
    ...(showReceipts ? [{ key: 'receipts' as const, label: t.tabs.receipts }] : []),
    ...(showInvoices ? [{ key: 'invoices' as const, label: t.tabs.invoices }] : []),
    ...(showAdjustments ? [{ key: 'adjustments' as const, label: t.tabs.adjustments }] : []),
  ];
  if (!tabs.length) return null;

  const current = tabs.some((tab) => tab.key === activeTab) ? activeTab : tabs[0].key;

  return (
    <View style={styles.container}>
      <Divider />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {tabs.map((tab) => {
          const selected = tab.key === current;
          return (
            <Chip
              key={tab.key}
              selected={selected}
              showSelectedCheck={false}
              mode={selected ? 'flat' : 'outlined'}
              onPress={() => onTabChange(tab.key)}
            >
              {tab.label}
            </Chip>
          );
        })}
      </ScrollView>

      {current === 'dispatches' ? (
        <SaleDeliveryNotes
          sale={sale}
          expanded={expanded}
          reportButton={
            <IconButton
              icon="package-variant-closed"
              iconColor={palette.primary}
              accessibilityLabel={format(t.tabs.dispatchReport, { saleNo: sale.saleNo })}
              onPress={() => setOpenDispatchReport(true)}
            />
          }
        />
      ) : null}

      {current === 'receipts' ? <SaleReceipts sale={sale} expanded={expanded} /> : null}

      {current === 'invoices' ? <SaleInvoices sale={sale} expanded={expanded} /> : null}

      {current === 'adjustments' && !sale.vfd_receipt ? (
        <SaleAdjustments sale={sale} expanded={expanded} />
      ) : null}

      {/* Web gates the dispatch report dialog with Sales:Read. */}
      {openDispatchReport ? (
        checkOrganizationPermission(PERMISSIONS.SALES_READ) ? (
          <SaleDispatchReportDialog sale={sale} onClose={() => setOpenDispatchReport(false)} />
        ) : (
          <UnauthorizedDialog onDismiss={() => setOpenDispatchReport(false)} />
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  chips: { flexDirection: 'row', gap: 8, paddingTop: 10 },
});
