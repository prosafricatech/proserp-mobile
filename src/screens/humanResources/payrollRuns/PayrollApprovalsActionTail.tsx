import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import PayrollApprovalDialog, { getNextPendingPayrollLevel } from './PayrollApprovalDialog';

type Props = {
  payrollRun: PayrollRun;
  selectedPayrollPeriod?: PayrollPeriod | null;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollApprovalsActionTail.tsx: the first
// approval of a submitted run, for holders of the pending level's role.
export default function PayrollApprovalsActionTail({
  payrollRun,
  selectedPayrollPeriod,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { hasOrganizationRole } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  const pendingLevel = getNextPendingPayrollLevel(payrollRun);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const runStatus = (payrollRun?.status || '').toLowerCase();
  const canApprove =
    !!pendingLevel &&
    (!pendingRoleName || hasOrganizationRole(pendingRoleName)) &&
    runStatus === 'submitted';

  return (
    <>
      {openDialog ? (
        <PayrollApprovalDialog
          isEditMode={false}
          payrollRun={payrollRun}
          onClose={() => setOpenDialog(false)}
          selectedPayrollPeriod={selectedPayrollPeriod}
          onNotice={onNotice}
        />
      ) : null}
      {canApprove ? (
        <IconButton
          icon="clipboard-check-outline"
          mode="outlined"
          size={20}
          iconColor={palette.primary}
          accessibilityLabel={dictionary.tooltips.approvePayrollRun}
          onPress={() => setOpenDialog(true)}
        />
      ) : null}
    </>
  );
}
