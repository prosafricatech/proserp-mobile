import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Button, Modal, Portal, ProgressBar, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import {
  inventoryConsumptionsApi,
  type InventoryConsumptionDetail,
  type InventoryConsumptionRow,
} from '../../../api/modules/procurement/inventoryConsumptions/services';
import type { InventoryConsumption } from '../../../api/modules/procurement/storeIssues/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { inventoryConsumptionHtml } from '../storeIssues/storeIssueHtml';
import { useConsumptionKeys } from './consumptionShared';

const t = dictionary.procurementExtra.consumptionsReports.consumptions;

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptionsOnScreen.jsx. The
// web table becomes one row per item: product (description, expense ledger) and quantity.
function ConsumptionOnScreen({ consumption }: { consumption: InventoryConsumptionDetail }) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const settings = authOrganization?.organization.settings;
  const mainColor = settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = settings?.contrast_text || '#FFFFFF';
  // Each item is expensed to the debit ledger of the journal at the same position.
  const items = consumption.items.map((item, index) => ({
    ...item,
    ledger: consumption.journals[index]?.debit_ledger,
  }));

  return (
    <View style={styles.document}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{t.document.title}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>
          {consumption.consumptionNo}
        </Text>
        {consumption.reference ? (
          <Text style={{ color: palette.textSecondary }}>
            {format(t.document.reference, { reference: consumption.reference })}
          </Text>
        ) : null}
      </View>

      <View style={styles.meta}>
        <Text style={[styles.metaLabel, { color: headerColor }]}>{t.document.consumptionDate}</Text>
        <Text style={{ color: palette.textPrimary }}>
          {readableDate(consumption.consumption_date)}
        </Text>
      </View>
      <View style={styles.meta}>
        <Text style={[styles.metaLabel, { color: headerColor }]}>{t.document.costCenter}</Text>
        <Text style={{ color: palette.textPrimary }}>{consumption.cost_center?.name}</Text>
      </View>

      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableHead, { backgroundColor: mainColor }]}>
          <Text style={[styles.headCell, styles.index, { color: contrastText }]}>#</Text>
          <Text style={[styles.headCell, styles.flex, { color: contrastText }]}>
            {`${t.document.product} / ${t.document.expenseLedger}`}
          </Text>
          <Text style={[styles.headCell, styles.quantity, { color: contrastText }]}>
            {t.document.quantity}
          </Text>
        </View>
        {items.map((item, index) => (
          <View
            key={index}
            style={[
              styles.tableRow,
              {
                backgroundColor: index % 2 === 1 ? `${palette.textSecondary}14` : palette.paper,
                borderColor: palette.divider,
              },
            ]}
          >
            <Text style={[styles.index, { color: palette.textPrimary }]}>{index + 1}</Text>
            <View style={styles.flex}>
              <Text style={[styles.product, { color: palette.textPrimary }]}>
                {item.product?.name}
              </Text>
              {item.description ? (
                <Text style={{ color: palette.textSecondary }}>{`(${item.description})`}</Text>
              ) : null}
              {item.ledger?.name ? (
                <Text style={{ color: palette.textSecondary }}>{item.ledger.name}</Text>
              ) : null}
            </View>
            <Text style={[styles.quantity, { color: palette.textPrimary }]}>
              {`${item.quantity.toLocaleString()} ${item.measurement_unit?.symbol ?? ''}`}
            </Text>
          </View>
        ))}
        {items.length === 0 ? (
          <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.document.noItems}</Text>
        ) : null}
      </View>
    </View>
  );
}

// Web's View dialog below lg (ActionDialogContent): the consumption on screen, a PDF toggle
// and Close. The PDF is the existing InventoryConsumptionPDF port (storeIssueHtml).
export default function InventoryConsumptionDocument({
  inventoryConsumption,
  onDismiss,
}: {
  inventoryConsumption: InventoryConsumptionRow;
  onDismiss: () => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const keys = useConsumptionKeys();
  const [showPdf, setShowPdf] = useState(false);

  const detail = useQuery({
    queryKey: keys.detail(inventoryConsumption.id),
    queryFn: () => inventoryConsumptionsApi.show(inventoryConsumption.id),
  });

  const html = useMemo(
    () =>
      showPdf && detail.data && authOrganization
        ? inventoryConsumptionHtml(
            detail.data as unknown as InventoryConsumption,
            authOrganization.organization
          )
        : null,
    [showPdf, detail.data, authOrganization]
  );

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={inventoryConsumption.consumptionNo} />
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.tooltips.togglePdfPreview}
              disabled={!detail.data}
              onPress={() => setShowPdf(true)}
            />
            <Appbar.Action
              icon="close"
              accessibilityLabel={dictionary.tooltips.close}
              onPress={onDismiss}
            />
          </Appbar.Header>
          <ScrollView contentContainerStyle={styles.content}>
            {detail.isFetching && !detail.data ? (
              <ProgressBar indeterminate />
            ) : detail.isError ? (
              <Text style={{ color: palette.error }}>
                {getErrorMessage(detail.error, t.loadFailed)}
              </Text>
            ) : detail.data ? (
              <ConsumptionOnScreen consumption={detail.data} />
            ) : null}
            <View style={styles.footer}>
              <Button mode="outlined" compact onPress={onDismiss}>
                {t.close}
              </Button>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
      {showPdf && detail.data ? (
        <DocumentViewer
          title={inventoryConsumption.consumptionNo}
          fileName={inventoryConsumption.consumptionNo}
          html={html}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12 },
  document: { gap: 12 },
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.semiBold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  meta: { gap: 2 },
  metaLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 6, overflow: 'hidden' },
  tableHead: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 8, gap: 8 },
  headCell: { fontFamily: fonts.semiBold, fontSize: 13 },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  index: { width: 24 },
  product: { fontFamily: fonts.medium },
  quantity: { width: 96, textAlign: 'right' },
  empty: { textAlign: 'center', paddingVertical: 24 },
  footer: { alignItems: 'flex-end', marginTop: 24 },
});
