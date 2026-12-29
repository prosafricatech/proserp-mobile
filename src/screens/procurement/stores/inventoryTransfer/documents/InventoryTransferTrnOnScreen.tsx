import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { InventoryTrnDetails } from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { readableDate } from '../../../../dashboard/format';
import {
  DocumentInfo,
  DocumentSectionTitle,
  DocumentTable,
  DocumentTitle,
  useDocumentColors,
} from '../shared/DocumentParts';

// Port of live-repo inventoryTransfer/InventoryTransferTrnOnScreen.jsx.

const d = dictionary.procurementExtra.storeOps.trnDocument;
const columns = dictionary.procurementExtra.storeOps.transferDocument;

type Props = { trn: InventoryTrnDetails; organization: Organization };

export default function InventoryTransferTrnOnScreen({ trn, organization }: Props) {
  const { palette, header } = useDocumentColors(organization);

  return (
    <View style={styles.wrap}>
      <DocumentTitle title={d.title} number={trn.trnNo} organization={organization} />

      <View style={styles.grid}>
        <DocumentInfo
          label={d.transferNo}
          value={trn.transfer?.transferNo}
          organization={organization}
        />
        <DocumentInfo
          label={d.dateReceived}
          value={readableDate(trn.date_received)}
          organization={organization}
        />
        <DocumentInfo label={d.receivedBy} value={trn.creator?.name} organization={organization} />
      </View>

      <DocumentSectionTitle title={d.items} organization={organization} />
      <DocumentTable
        organization={organization}
        emptyText={d.noItems}
        columns={[
          { key: 'sn', label: columns.sn, flex: 0.6 },
          { key: 'product', label: columns.product, flex: 3 },
          { key: 'quantity', label: columns.quantity, flex: 1.6, right: true },
        ]}
        // WEB-QUIRK: `${quantity} ${symbol}` reads "… undefined" for a line without a unit.
        rows={trn.items.map((item, index) => [
          { text: String(index + 1) },
          { text: item.product?.name ?? '' },
          { text: `${item.quantity} ${item.measurement_unit?.symbol}` },
        ])}
      />

      {trn.remarks ? (
        <View style={styles.remarks}>
          <Text style={[styles.remarksTitle, { color: header }]}>{d.remarks}</Text>
          <Text style={[styles.remarksBody, { color: palette.textPrimary }]}>{trn.remarks}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  remarks: { gap: 8 },
  remarksTitle: { fontFamily: fonts.semiBold, fontSize: 16 },
  remarksBody: { paddingHorizontal: 8, lineHeight: 22 },
});
