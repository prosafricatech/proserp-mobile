import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, ProgressBar, Text } from 'react-native-paper';
import {
  inventoryTransfersApi,
  type InventoryTransferRow,
  type InventoryTransferType,
} from '../../../../../api/modules/procurement/inventoryTransfers/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { inventoryTransferKeys } from '../shared/storeOpsQueries';
import InventoryTransferListItemAction from './InventoryTransferListItemAction';
import InventoryTransferTrns from './InventoryTransferTrns';

// Port of live-repo inventoryTransfer/listItem/InventoryTransferListItem.jsx: the accordion
// becomes an expandable card; its details hold the actions and the transfer's TRNs.

const x = dictionary.procurementExtra.storeOps;

type Props = {
  transfer: InventoryTransferRow;
  // The list's type filter (web passes queryParams.type).
  type: InventoryTransferType;
  onNotice: (message: string) => void;
};

function TagChip({ label, hint }: { label: string; hint: string }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.chip, { backgroundColor: palette.divider }]}
      accessible
      accessibilityLabel={`${hint}: ${label}`}
    >
      <Text style={[styles.chipText, { color: palette.textPrimary }]}>{label}</Text>
    </View>
  );
}

export default function InventoryTransferListItem({ transfer, type, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [expanded, setExpanded] = useState(false);

  const trnsQuery = useQuery({
    queryKey: inventoryTransferKeys.trns(authOrganization?.organization.id, transfer.id),
    queryFn: () => inventoryTransfersApi.trns(transfer.id),
    enabled: expanded,
  });

  const statusColor =
    transfer.status === 'Completed' || transfer.status === 'Fully Received'
      ? palette.success
      : transfer.status === 'Partially Received'
        ? palette.info
        : palette.primary;
  const costCenters = `${transfer.source_cost_center?.name} ➡ ${transfer.destination_cost_center?.name}`;

  return (
    <Card mode="outlined" style={[styles.card, { borderColor: palette.divider }]}>
      <Pressable
        onPress={() => setExpanded((previous) => !previous)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${transfer.transferNo}, ${x.transfers.expand}`}
        style={styles.summary}
      >
        <View
          style={[
            styles.expandIcon,
            { borderColor: expanded ? palette.primary : palette.textSecondary },
          ]}
        >
          <Icon
            source={expanded ? 'minus' : 'plus'}
            size={18}
            color={expanded ? palette.primary : palette.textSecondary}
          />
        </View>
        <View style={styles.summaryBody}>
          <View style={styles.headRow}>
            <View style={styles.flex}>
              <Text
                style={{ color: palette.textSecondary }}
                accessibilityHint={dictionary.tooltips.transferDate}
              >
                {readableDate(transfer.transfer_date)}
              </Text>
              <Text
                style={[styles.number, { color: palette.textPrimary }]}
                accessibilityHint={dictionary.tooltips.transferNo}
              >
                {transfer.transferNo}
              </Text>
            </View>
            <View
              style={[styles.status, { backgroundColor: statusColor }]}
              accessible
              accessibilityLabel={`${dictionary.tooltips.status}: ${transfer.status}`}
            >
              <Text style={styles.statusText}>{transfer.status}</Text>
            </View>
          </View>

          {type === 'external' || type === 'internal' ? (
            <>
              <Text
                style={{ color: palette.textPrimary }}
                accessibilityHint={dictionary.tooltips.sourceAndDestinationStore}
              >
                {`${transfer.source_store?.name} ➡ ${transfer.destination_store?.name}`}
              </Text>
              {transfer.cost_center_change_transfer === null ? (
                <TagChip
                  label={transfer.source_cost_center?.name ?? ''}
                  hint={dictionary.tooltips.costCenter}
                />
              ) : (
                <TagChip
                  label={costCenters}
                  hint={dictionary.tooltips.sourceAndDestinationCostCenters}
                />
              )}
            </>
          ) : null}
          {type === 'cost center change' ? (
            <TagChip
              label={costCenters}
              hint={dictionary.tooltips.sourceAndDestinationCostCenter}
            />
          ) : null}
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { backgroundColor: palette.paper }]}>
          {trnsQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}
          <InventoryTransferListItemAction transfer={transfer} onNotice={onNotice} />
          <InventoryTransferTrns
            transfer={transfer}
            trns={trnsQuery.data}
            onNotice={onNotice}
            // Web toggles the accordion after an unreceive.
            onUnreceived={() => setExpanded((previous) => !previous)}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12 },
  expandIcon: {
    borderWidth: 1,
    borderRadius: 4,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  summaryBody: { flex: 1, gap: 6 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flex: { flex: 1 },
  number: { fontFamily: fonts.semiBold },
  status: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  statusText: { color: '#FFFFFF', fontSize: 12, fontFamily: fonts.medium },
  chip: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  chipText: { fontSize: 12 },
  details: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
});
