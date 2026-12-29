import React from 'react';
import { LoanRequests } from '../../humanResources/loanRequests/LoanRequests';

// Port of live-repo accounts/approvedLoans/ApprovedLoans.tsx.
export function ApprovedLoans() {
  return <LoanRequests defaultStatus="approved" />;
}
