import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { payrollRunsApi } from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import PayrollRunForm from './PayrollRunForm';
import { payrollRunKeys, useNotice, useOrganizationId } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.actionTail;

type Props = {
  payrollPeriod: PayrollPeriod | null;
  payrollRun?: PayrollRun | null;
  onSuccess?: () => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollRunActionTail.tsx: the "+" that creates
// a run for the selected period, unless the period already has a company-wide run.
export default function PayrollRunActionTail({
  payrollPeriod,
  payrollRun = null,
  onSuccess,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const { notify, noticeNode } = useNotice();
  const [openDialog, setOpenDialog] = useState(false);

  // ---- Existing runs for this period ----
  const { data: runsData } = useQuery({
    queryKey: payrollRunKeys.forPeriod(orgId, payrollPeriod?.id),
    queryFn: () => payrollRunsApi.list({ payroll_period_id: payrollPeriod?.id }),
    enabled: !!payrollPeriod?.id,
  });
  const runs: PayrollRun[] = runsData?.data || [];

  const hasCompanyWideRun = runs.some((run) => run.cost_center_id === null);
  const hasBranchRuns = runs.some((run) => run.cost_center_id !== null);
  const canCreateRun = !hasCompanyWideRun && (runs.length === 0 || hasBranchRuns);
  const isDisabled = !payrollPeriod?.id || !canCreateRun;

  const disabledReason = !payrollPeriod?.id
    ? t.selectPeriodFirst
    : hasCompanyWideRun
      ? t.companyWideExists
      : '';

  return (
    <>
      {openDialog ? (
        <PayrollRunForm
          onClose={() => setOpenDialog(false)}
          payrollPeriod={payrollPeriod}
          payrollRun={payrollRun}
          onSuccess={() => onSuccess?.()}
          runs={runs}
          onNotice={notify}
        />
      ) : null}
      <IconButton
        icon="plus"
        mode="outlined"
        size={22}
        iconColor={palette.primary}
        accessibilityLabel={isDisabled ? disabledReason : t.create}
        disabled={isDisabled}
        onPress={() => setOpenDialog(true)}
      />
      {noticeNode}
    </>
  );
}
