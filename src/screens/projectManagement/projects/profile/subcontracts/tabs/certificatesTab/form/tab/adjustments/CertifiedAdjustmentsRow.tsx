// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/form/tab/
// adjustments/CertifiedAdjustmentsRow.tsx: one adjustment line (addition / deduction, description
// with its percentage, complement ledger, amount). Tapping the row or Edit opens the line form in
// place; Remove drops the line.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import { useLedgerSelectOptions } from '../../../../../../../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../../../../../../../i18n';
import { fonts } from '../../../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../../../theme/ThemeProvider';
import {
  isDeduction,
  twoDecimals,
  type AdjustmentLine,
  type LineFormHandle,
} from '../../certificateLines';
import LineValue from '../../LineValue';
import CertifiedAdjustments from './CertifiedAdjustments';

const shared = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

type Props = {
  adjustment: AdjustmentLine;
  index: number;
  grossAmount: number;
  // Registers the open editor with the certificate form ("Add & Submit").
  formRef: (handle: LineFormHandle | null) => void;
  onReplace: (index: number, line: AdjustmentLine) => void;
  onRemove: (index: number) => void;
};

export default function CertifiedAdjustmentsRow({
  adjustment,
  index,
  grossAmount,
  formRef,
  onReplace,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  // Web looks the name up among every ledger (ungroupedLedgerOptions). It matches either id, so
  // after the ledger was changed it can still find the old one; mobile reads the line's current
  // ledger, as the payload does.
  const { ledgers } = useLedgerSelectOptions();
  const complementLedgerId = adjustment.complement_ledger_id || adjustment.complement_ledger?.id;
  const complementLedger = ledgers.find((ledger) => ledger.id === complementLedgerId);

  if (showForm) {
    return (
      <View>
        <Divider style={styles.divider} />
        {/* Deviation: web gives the row editor no grossAmount (it defaults to 0), so editing a
            "% of Gross" line computes an amount of 0 and its Done is refused without a message.
            Mobile passes the certificate's gross, as the add form gets. */}
        <CertifiedAdjustments
          ref={formRef}
          adjustment={adjustment}
          grossAmount={grossAmount}
          onCancelEdit={() => setShowForm(false)}
          onSubmitLine={(line) => {
            onReplace(index, line);
            setShowForm(false);
          }}
        />
      </View>
    );
  }

  return (
    <View>
      <Divider style={styles.divider} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tips.editAdjustment}
        onPress={() => setShowForm(true)}
      >
        <View style={styles.row}>
          <Text style={[styles.index, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
          <View style={styles.flex}>
            <Text accessibilityHint={tips.type} style={{ color: palette.textPrimary }}>
              {isDeduction(adjustment.type) ? shared.deductionSign : shared.additionSign}
            </Text>
            <Text style={[styles.description, { color: palette.textPrimary }]}>
              {adjustment.description || '-'}
              {adjustment.percentage != null ? ` (${Number(adjustment.percentage)}%)` : ''}
            </Text>
            <Text
              variant="bodySmall"
              accessibilityHint={tips.complementLedger}
              style={{ color: palette.textSecondary }}
            >
              {complementLedger?.name || '-'}
            </Text>
          </View>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.editAdjustment}
            onPress={() => setShowForm(true)}
          />
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.removeAdjustment}
            onPress={() => onRemove(index)}
          />
        </View>
        <View style={styles.values}>
          <LineValue label={tips.amount} value={twoDecimals(Number(adjustment.amount) || 0)} bold />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { marginVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  index: { minWidth: 20, fontFamily: fonts.medium },
  flex: { flex: 1, gap: 2 },
  description: { fontFamily: fonts.semiBold, fontSize: 14 },
  values: { flexDirection: 'row', paddingLeft: 28, paddingBottom: 8 },
});
