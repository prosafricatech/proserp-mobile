import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Chip, Icon, Text } from 'react-native-paper';
import type { Proforma } from '../../../api/modules/pos/proformas/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import ProformaItemAction from './ProformaItemAction';
import { currencyAmount } from './proformaQueries';

const tips = dictionary.tooltips;
const status = dictionary.posExtra.proformas.status;

type Props = {
  proforma: Proforma;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/proformaInvoices/ProformaListItem.tsx: number and date, client,
// expiry, validity status, amount (VAT included), attachments count and the row actions.
export default function ProformaListItem({ proforma, onNotice }: Props) {
  const { palette } = useAppTheme();
  // Web compares the expiry date with the time the row renders; mobile takes the time the row
  // mounts (render must stay pure).
  const [now] = useState(() => Date.now());

  const expiryTime = proforma.expiry_date ? new Date(proforma.expiry_date).getTime() : null;
  const isValid = expiryTime !== null && now < expiryTime;
  const statusLabel =
    expiryTime === null ? status.notApplicable : isValid ? status.valid : status.expired;
  const statusColor =
    expiryTime === null ? palette.textSecondary : isValid ? palette.primary : palette.warning;
  const total = (proforma.amount || 0) + (proforma.vat_amount || 0);
  const attachments = proforma.attachments_count ?? 0;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text
            style={[styles.number, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.proformaNo}: ${proforma.proformaNo ?? ''}`}
          >
            {proforma.proformaNo}
          </Text>
          <Text
            variant="bodySmall"
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.proformaDate}: ${readableDate(proforma.proforma_date)}`}
          >
            {readableDate(proforma.proforma_date)}
          </Text>
        </View>
        <Chip
          compact
          mode="outlined"
          style={{ borderColor: statusColor }}
          textStyle={{ color: statusColor }}
          accessibilityLabel={`${tips.status}: ${statusLabel}`}
        >
          {statusLabel}
        </Chip>
        <ProformaItemAction proforma={proforma} onNotice={onNotice} />
      </View>

      <Text
        style={[styles.client, { color: palette.textPrimary }]}
        accessibilityLabel={`${tips.client}: ${proforma.stakeholder?.name ?? ''}`}
      >
        {proforma.stakeholder?.name}
      </Text>

      {proforma.expiry_date ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {`${tips.expiryDate}: ${readableDate(proforma.expiry_date)}`}
        </Text>
      ) : null}

      <View style={styles.row}>
        <Text
          style={[styles.amount, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.amount}: ${currencyAmount(total, proforma.currency?.code)}`}
        >
          {currencyAmount(total, proforma.currency?.code)}
        </Text>
        {attachments > 0 ? (
          <View
            style={styles.attachments}
            accessible
            accessibilityLabel={`${tips.attachmentsCount}: ${attachments}`}
          >
            <Icon source="paperclip" size={18} color={palette.textSecondary} />
            <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
              {attachments}
            </Badge>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, padding: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  number: { fontFamily: fonts.semiBold, fontSize: 15 },
  client: { fontFamily: fonts.medium },
  amount: { flex: 1, fontFamily: fonts.semiBold },
  attachments: { paddingRight: 8, paddingTop: 4 },
  badge: { position: 'absolute', top: -4, right: 0 },
});
