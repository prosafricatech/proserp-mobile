import React from 'react';
import { StyleSheet } from 'react-native';
import { ActivityIndicator, Modal, Portal } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { useAppTheme } from '../../../theme/ThemeProvider';
import SalarySheetDialog from '../payrollPeriods/SalarySheetDialog';
import type { SalarySheetRow } from './payrollRunShared';

export type SalarySheetData = { rows: SalarySheetRow[]; periodLabel: string };

// Web: while a preview loads it shows <Dialog open><LinearProgress /></Dialog>, then the
// payroll periods' SalarySheetDialog with the rows built from the preview.
export function LoadingOverlay() {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Modal
        visible
        dismissable={false}
        contentContainerStyle={[styles.box, { backgroundColor: palette.paper }]}
      >
        <ActivityIndicator />
      </Modal>
    </Portal>
  );
}

export default function RunSalarySheet({
  data,
  isLoading,
  onClose,
  selectedPayrollPeriod,
}: {
  data: SalarySheetData | null;
  isLoading: boolean;
  onClose: () => void;
  selectedPayrollPeriod?: PayrollPeriod | null;
}) {
  if (isLoading) return <LoadingOverlay />;
  if (!data) return null;
  return (
    <SalarySheetDialog
      open
      onClose={onClose}
      periodLabel={data.periodLabel}
      rows={data.rows}
      isLoading={isLoading}
      selectedPayrollPeriod={selectedPayrollPeriod}
    />
  );
}

const styles = StyleSheet.create({
  box: { margin: 32, padding: 24, borderRadius: 12 },
});
