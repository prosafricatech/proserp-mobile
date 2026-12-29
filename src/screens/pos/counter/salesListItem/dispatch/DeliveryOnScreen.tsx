import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { DeliveryNoteDetails } from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';

const d = dictionary.posExtra.deliveries.document;

type Props = {
  delivery: DeliveryNoteDetails;
  organization: Organization;
};

// Port of live-repo dispatch/DispatchOnScreen.tsx: the dispatch as web shows it on screen.
export function DispatchOnScreen(props: Props) {
  return <DeliveryOnScreen {...props} deliveryNote={false} />;
}

// Port of live-repo dispatch/DeliveryNoteOnScreen.tsx: the delivery note on screen, with
// the customer it goes to.
export function DeliveryNoteOnScreen(props: Props) {
  return <DeliveryOnScreen {...props} deliveryNote />;
}

// The two web views share one layout; their items table becomes one card per item.
function DeliveryOnScreen({
  delivery,
  organization,
  deliveryNote,
}: Props & { deliveryNote: boolean }) {
  const { palette, isDark } = useAppTheme();
  // Deliberate deviation: web means to switch to green in dark mode but checks a theme field
  // that never matches; mobile applies it so the headings stay readable.
  const headerColor = isDark ? '#29f096' : organization.settings?.main_color || '#2113AD';
  const stakeholder = delivery.sale?.stakeholder;

  const meta = (label: string, value?: string | null) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value ?? ''}</Text>
    </View>
  );
  const box = [styles.box, { borderColor: palette.divider, backgroundColor: palette.background }];
  const cell = (label: string, value: string) => (
    <View style={styles.cell}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const stakeholderRows = stakeholder
    ? [
        { label: d.tin, value: stakeholder.tin },
        { label: d.vrn, value: stakeholder.vrn },
        { label: d.phone, value: stakeholder.phone },
        { label: d.email, value: stakeholder.email },
      ].filter((row) => row.value)
    : [];
  const hasAdditionalInfo =
    !!delivery.vehicle_information || !!delivery.driver_information || !!delivery.remarks;

  return (
    <View style={styles.wrap}>
      {/* Header */}
      <View style={styles.center}>
        <Text style={[styles.title, { color: headerColor }]}>
          {deliveryNote ? d.deliveryNote : d.saleDispatch}
        </Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{delivery.deliveryNo}</Text>
      </View>

      {/* Dispatch info */}
      <View style={styles.metaGrid}>
        {meta(d.dispatchDate, readableDate(delivery.dispatch_date))}
        {meta(d.dispatchedBy, delivery.creator?.name)}
        {meta(deliveryNote ? d.dispatchFrom : d.from, delivery.dispatch_from)}
        {meta(d.destination, delivery.destination)}
      </View>

      {/* Deliver to (delivery note only) */}
      {deliveryNote && stakeholder ? (
        <View style={box}>
          <Text style={[styles.sectionTitle, { color: headerColor }]}>{d.deliverTo}</Text>
          <Divider style={styles.divider} />
          <Text style={[styles.medium, { color: palette.textPrimary }]}>{stakeholder.name}</Text>
          {stakeholder.address ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {stakeholder.address}
            </Text>
          ) : null}
          {stakeholderRows.map((row) => (
            <View key={row.label} style={styles.pairRow}>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {`${row.label}:`}
              </Text>
              <Text variant="bodySmall" style={[styles.medium, { color: palette.textPrimary }]}>
                {row.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Items */}
      <Text style={[styles.sectionTitle, { color: headerColor }]}>{d.productService}</Text>
      <View style={box}>
        {delivery.items.map((item, index) => (
          <View key={`${item.product.name}-${index}`} style={styles.item}>
            {index > 0 ? <Divider style={styles.divider} /> : null}
            <Text style={[styles.bold, { color: palette.textPrimary }]}>
              {`${index + 1}. ${item.product.name}`}
            </Text>
            <View style={styles.cells}>
              {cell(
                d.unit,
                deliveryNote
                  ? item.sale_item.measurement_unit?.symbol || '-'
                  : (item.sale_item.measurement_unit?.symbol ?? '')
              )}
              {cell(d.quantity, item.quantity.toLocaleString())}
              {cell(d.store, item.store?.name ?? '')}
            </View>
          </View>
        ))}
      </View>

      {/* Additional info */}
      {hasAdditionalInfo ? (
        <View style={styles.metaGrid}>
          {delivery.vehicle_information
            ? meta(d.vehicleInformation, delivery.vehicle_information)
            : null}
          {delivery.driver_information
            ? meta(d.driverInformation, delivery.driver_information)
            : null}
          {delivery.remarks ? (
            <View style={styles.fullMeta}>
              <Text style={[styles.metaLabel, { color: headerColor }]}>{d.remarks}</Text>
              <Text style={{ color: palette.textPrimary }}>{delivery.remarks}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  center: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  fullMeta: { flexBasis: '100%', gap: 2 },
  metaLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  box: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  divider: { marginVertical: 6 },
  pairRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  item: { gap: 4 },
  cells: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1, gap: 2 },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
});
