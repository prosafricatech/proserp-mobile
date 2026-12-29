import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import {
  myHrPayslipsApi,
  type MyHrPayslipDetail,
} from '../../../../api/modules/humanResources/myHr/payslips/services';
import type { MyHrProfile } from '../../../../api/modules/humanResources/myHr/profile/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import {
  calculateGrossSalary,
  calculateNetSalary,
  calculateTotalAllowances,
  calculateTotalDeductions,
} from '../../payroll/payrollUtils';
import PayslipViewDialog, { type MappedPayslip } from '../../payroll/PayslipViewDialog';
import { useMyHrProfile } from '../useMyHrProfile';

const t = dictionary.myHr.payslips;

// Web mapPayslipForDialog: same totals the HR-side payslip dialog uses, plus the
// employee's name/number from the cached MyHr profile.
function mapPayslipForDialog(
  raw: MyHrPayslipDetail | undefined,
  profile?: MyHrProfile & { middle_name?: string }
): MappedPayslip | null {
  if (!raw) return null;
  const allowances = raw.allowances || [];
  const deductions = raw.deductions || [];
  const basicSalary = raw.basic_salary || 0;
  return {
    ...raw,
    employee: profile
      ? {
          name: [profile.first_name, profile.middle_name, profile.last_name]
            .filter(Boolean)
            .join(' '),
        }
      : undefined,
    employee_number: profile?.employee_number,
    allowances,
    deductions,
    employer_contributions: raw.employer_contributions || [],
    total_allowances: calculateTotalAllowances(allowances),
    total_deductions: calculateTotalDeductions(deductions),
    gross_salary: calculateGrossSalary(basicSalary, allowances),
    net_salary: calculateNetSalary(basicSalary, allowances, deductions),
  };
}

// Port of live-repo humanResources/myHr/payslipsTab/MyHrPayslipItemAction.tsx.
export default function MyHrPayslipItemAction({ payslipId }: { payslipId: number }) {
  const { authOrganization } = useAuth();
  const [open, setOpen] = useState(false);
  const profile = useMyHrProfile().data;

  const { data: payslip, isLoading } = useQuery({
    queryKey: ['myHr', authOrganization?.organization?.id, 'payslip', payslipId],
    queryFn: () => myHrPayslipsApi.payslip(payslipId),
    enabled: open,
  });

  return (
    <>
      <IconButton
        icon="eye-outline"
        size={20}
        accessibilityLabel={t.viewPayslip}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <PayslipViewDialog
          payslip={mapPayslipForDialog(payslip, profile)}
          isLoading={isLoading}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
