import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { employeesApi } from '../../../api/modules/humanResources/employees/services';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import EmployeeForm from './EmployeeForm';
import EmployeeOnboardingDialog from './onboarding/EmployeeOnboardingDialog';
import { EmployeeAllowanceBulkAssignDialog } from './profile/employeeAllowances/EmployeeAllowanceBulkAssignDialog';
import { EmployeeAllowanceBulkUploadDialog } from './profile/employeeAllowances/EmployeeAllowanceBulkUploadDialog';

const t = dictionary.hr.employees;
const tips = dictionary.tooltips;

// Web's Excel green for the import button.
const EXCEL_GREEN = '#217346';

type OpenDialog = 'create' | 'onboarding' | 'bulkAllowances' | 'assignAllowances' | null;

// Port of live-repo employees/EmployeeActionTail.tsx: Excel import menu (onboarding, bulk
// allowances upload, assign allowances), export to Excel and add employee.
export default function EmployeeActionTail({ onNotice }: { onNotice: (message: string) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);

  // Mobile: the exported workbook goes to the share sheet instead of a browser download.
  const exportMutation = useMutation({
    mutationFn: async () => {
      const buffer = await employeesApi.exportExcel({});
      await shareExcel(buffer, 'Employees.xlsx');
    },
    onError: (error) => onNotice(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const open = (dialog: OpenDialog) => {
    setMenuOpen(false);
    setOpenDialog(dialog);
  };
  const close = () => setOpenDialog(null);

  return (
    <View style={styles.row}>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="file-excel-outline"
            iconColor={EXCEL_GREEN}
            accessibilityLabel={tips.employeeOnboardingImport}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item title={tips.employeeOnboardingImport} onPress={() => open('onboarding')} />
        <Menu.Item title={tips.bulkEmployeeAllowances} onPress={() => open('bulkAllowances')} />
        <Menu.Item title={tips.assignEmployeeAllowances} onPress={() => open('assignAllowances')} />
      </Menu>
      <IconButton
        icon="file-download-outline"
        accessibilityLabel={tips.exportEmployeesToExcel}
        disabled={exportMutation.isPending}
        onPress={() => exportMutation.mutate()}
      />
      <IconButton
        icon="plus"
        mode="contained"
        accessibilityLabel={tips.addEmployee}
        onPress={() => setOpenDialog('create')}
      />

      {openDialog === 'create' ? <EmployeeForm onDismiss={close} onSaved={onNotice} /> : null}
      {openDialog === 'onboarding' ? (
        <EmployeeOnboardingDialog onDismiss={close} onNotice={onNotice} />
      ) : null}
      {openDialog === 'bulkAllowances' ? (
        <EmployeeAllowanceBulkUploadDialog onClose={close} />
      ) : null}
      {openDialog === 'assignAllowances' ? (
        <EmployeeAllowanceBulkAssignDialog onClose={close} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
