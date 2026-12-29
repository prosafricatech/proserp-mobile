import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployeeAttendanceDialog, { type AttendanceFeedback } from './EmployeeAttendanceDialog';

// Web's Excel-green import icon (#217346).
const EXCEL_GREEN = '#217346';

// Port of live-repo employeesAttendance/EmployeesAteendanceActionTail.tsx.
export default function EmployeesAttendanceActionTail() {
  const { palette } = useAppTheme();
  const [openAttendanceDialog, setOpenAttendanceDialog] = useState(false);
  const [feedback, setFeedback] = useState<AttendanceFeedback | null>(null);

  const toneColor = {
    success: palette.success,
    warning: palette.warning,
    error: palette.error,
  };

  return (
    <>
      <IconButton
        icon="file-excel-outline"
        mode="outlined"
        iconColor={EXCEL_GREEN}
        accessibilityLabel={dictionary.tooltips.employeeAttendanceImport}
        onPress={() => setOpenAttendanceDialog(true)}
      />

      {openAttendanceDialog ? (
        <EmployeeAttendanceDialog
          onClose={() => setOpenAttendanceDialog(false)}
          onFeedback={setFeedback}
        />
      ) : null}

      <Portal>
        <Snackbar
          visible={!!feedback}
          onDismiss={() => setFeedback(null)}
          duration={4000}
          style={feedback ? { backgroundColor: toneColor[feedback.tone] } : undefined}
        >
          {feedback?.message}
        </Snackbar>
      </Portal>
    </>
  );
}
