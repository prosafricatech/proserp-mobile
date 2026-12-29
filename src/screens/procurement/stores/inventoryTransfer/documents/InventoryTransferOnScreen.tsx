import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { InventoryTransferDetails } from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary } from '../../../../../i18n';
import { readableDate } from '../../../../dashboard/format';
import {
  DocumentInfo,
  DocumentSectionTitle,
  DocumentTable,
  DocumentTitle,
} from '../shared/DocumentParts';

// Port of live-repo inventoryTransfer/InventoryTransferOnScreen.jsx.

const d = dictionary.procurementExtra.storeOps.transferDocument;

type Props = { transfer: InventoryTransferDetails; organization: Organization };

export default function InventoryTransferOnScreen({ transfer, organization }: Props) {
  const hasExtras =
    !!transfer.vehicle_information || !!transfer.driver_information || !!transfer.narration;

  return (
    <View style={styles.wrap}>
      <DocumentTitle title={d.title} number={transfer.transferNo} organization={organization} />

      <View style={styles.grid}>
        <DocumentInfo
          label={d.transferDate}
          value={readableDate(transfer.transfer_date)}
          organization={organization}
        />
        <DocumentInfo
          label={d.costCenter}
          value={`${transfer.source_cost_center?.name ?? ''} → ${transfer.destination_cost_center?.name ?? ''}`}
          organization={organization}
        />
        <DocumentInfo
          label={d.store}
          value={`${transfer.source_store?.name ?? ''} → ${transfer.destination_store?.name ?? ''}`}
          organization={organization}
        />
        <DocumentInfo
          label={d.transferredBy}
          value={transfer.creator?.name}
          organization={organization}
        />
      </View>

      <DocumentSectionTitle title={d.items} organization={organization} />
      <DocumentTable
        organization={organization}
        emptyText={d.noItems}
        columns={[
          { key: 'sn', label: d.sn, flex: 0.6 },
          { key: 'product', label: d.product, flex: 3 },
          { key: 'quantity', label: d.quantity, flex: 1.6, right: true },
        ]}
        // WEB-QUIRK: web prints `${quantity} ${symbol}`, so a line without a unit reads
        // "… undefined".
        rows={transfer.items.map((item, index) => [
          { text: String(index + 1) },
          { text: item.product?.name ?? '' },
          { text: `${item.quantity} ${item.measurement_unit?.symbol}` },
        ])}
      />

      {hasExtras ? (
        <View style={styles.extras}>
          {transfer.vehicle_information ? (
            <DocumentInfo
              label={d.vehicleInformation}
              value={transfer.vehicle_information}
              hint={dictionary.tooltips.informationAboutTheVehicleUsedFor}
              organization={organization}
            />
          ) : null}
          {transfer.driver_information ? (
            <DocumentInfo
              label={d.driverInformation}
              value={transfer.driver_information}
              hint={dictionary.tooltips.informationAboutTheDriverHandlingThe}
              organization={organization}
            />
          ) : null}
          {transfer.narration ? (
            <DocumentInfo
              label={d.narration}
              value={transfer.narration}
              organization={organization}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  extras: { gap: 16, paddingHorizontal: 8 },
});
