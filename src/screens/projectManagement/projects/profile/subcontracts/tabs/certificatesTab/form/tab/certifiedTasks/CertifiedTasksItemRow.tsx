// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/form/tab/
// certifiedTasks/CertifiedTasksItemRow.tsx: one certified task line (task, remarks, quantity,
// rate, the VAT when the certificate charges it, line total) with Edit (opens the line form in
// place) and Remove.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../../../../../../../i18n';
import { fonts } from '../../../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../../../theme/ThemeProvider';
import { twoDecimals, type CertifiedTaskLine, type LineFormHandle } from '../../certificateLines';
import LineValue from '../../LineValue';
import CertifiedTasksItemForm from './CertifiedTasksItemForm';

const tips = dictionary.tooltips;

type Props = {
  taskItem: CertifiedTaskLine;
  index: number;
  vatPercentage: number;
  subcontractId?: number;
  certificateDate: string;
  // Registers the open editor with the certificate form ("Add & Submit").
  formRef: (handle: LineFormHandle | null) => void;
  onReplace: (index: number, line: CertifiedTaskLine) => void;
  onRemove: (index: number) => void;
};

export default function CertifiedTasksItemRow({
  taskItem,
  index,
  vatPercentage,
  subcontractId,
  certificateDate,
  formRef,
  onReplace,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  const taskName = taskItem.task?.name || taskItem.task_name || '-';
  const quantity = Number(taskItem.certified_quantity) || 0;
  const unitSymbol =
    taskItem.unit_symbol ||
    taskItem.task?.measurement_unit?.symbol ||
    taskItem.measurement_unit?.symbol ||
    '';
  const rate = Number(taskItem.rate ?? taskItem.task?.rate) || 0;
  const vatFactor = vatPercentage > 0 ? vatPercentage / 100 : 0;
  const vatAmount = quantity * rate * vatFactor;
  const lineTotal = quantity * rate * (1 + vatFactor);

  if (showForm) {
    return (
      <View>
        <Divider />
        <CertifiedTasksItemForm
          ref={formRef}
          subcontractId={subcontractId}
          certificateDate={certificateDate}
          taskItem={taskItem}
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
      <Divider />
      <View style={styles.row}>
        <Text style={[styles.index, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
        <View style={styles.flex}>
          <Text
            accessibilityHint={tips.projectTask}
            style={[styles.name, { color: palette.textPrimary }]}
          >
            {taskName}
          </Text>
          {taskItem.remarks ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {taskItem.remarks}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editTask}
          onPress={() => setShowForm(true)}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeTask}
          onPress={() => onRemove(index)}
        />
      </View>
      <View style={styles.values}>
        <LineValue label={tips.quantity} value={`${quantity} ${unitSymbol}`.trim() || '0'} />
        <LineValue label={tips.rate} value={rate.toLocaleString('en-US')} />
        {vatFactor ? <LineValue label={tips.vat} value={twoDecimals(vatAmount)} /> : null}
        <LineValue label={tips.lineTotal} value={twoDecimals(lineTotal)} bold />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  index: { minWidth: 20, fontFamily: fonts.medium },
  flex: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingLeft: 28,
    paddingBottom: 8,
  },
});
