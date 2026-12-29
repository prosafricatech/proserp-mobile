import React from 'react';
import { PayrollRuns } from '../../humanResources/payrollRuns/PayrollRuns';

// Port of live-repo accounts/approvedPayrollRuns/ApprovedPayrollRuns.tsx: once approved, a run
// stays on this list through every later stage.
const APPROVED_ONWARD_STATUSES = 'approved,posted,partially_paid,paid,completed';

export function ApprovedPayrollRuns() {
  return <PayrollRuns defaultStatus={APPROVED_ONWARD_STATUSES} />;
}
