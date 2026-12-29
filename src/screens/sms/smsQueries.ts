// Query keys of the SMS page, under ['sms', organizationId, ...]. Lists rendered by ProsRqList
// pass their key as `queryKey`; ProsRqList appends { keyword, filters } itself. SMS is online
// only: nothing here is saved on the device (no persistedQuery).
//
// Web key → mobile key:
// - ['sms-balance'] (SmsBalanceCard) → balance(org).
// - ['sms-messages', { page, limit }] → messages(org) · ['sms-transactions', { page, limit }] →
//   transactions(org).
// - ['stakeholder-groups-options'] (bulk send's groups) → stakeholderGroupOptions(org).
// - ['stakeholders', 'all'] (StakeholderSelectProvider, bulk send's stakeholders): not an SMS
//   key; the shared useStakeholderOptionsQuery (masters/stakeholders/stakeholderQueries) is reused.
// - ['sms-stakeholder-total-count'] → stakeholderTotalCount(org).
// - ['sms-employee-filter', gender, departmentId, costCenterId] → employeeFilter(org, filter).
// - ['sms-employee-total-count'] → employeeTotalCount(org).
// - ['fetchDepartments'] (the picker's DepartmentSelector): not an SMS key; useAllDepartments
//   (humanResources/employees/employeesShared) is reused.
//
// Invalidations (web lists): send and bulk send → balance, messages and transactions.

import type { QueryClient, QueryKey } from '@tanstack/react-query';

type OrganizationId = number | string | undefined;

/** The employee picker's filters as they key its search (web: gender, department, cost center). */
export type SmsEmployeeFilterKey = {
  gender: string;
  departmentId: string | null;
  costCenterId: string | null;
};

const root = (organizationId: OrganizationId): QueryKey => ['sms', organizationId];

export const smsKeys = {
  all: root,
  balance: (organizationId: OrganizationId) => [...root(organizationId), 'balance'],
  messages: (organizationId: OrganizationId) => [...root(organizationId), 'messages'],
  transactions: (organizationId: OrganizationId) => [...root(organizationId), 'transactions'],
  stakeholderGroupOptions: (organizationId: OrganizationId) => [
    ...root(organizationId),
    'stakeholderGroupOptions',
  ],
  stakeholderTotalCount: (organizationId: OrganizationId) => [
    ...root(organizationId),
    'stakeholderTotalCount',
  ],
  employeeFilter: (organizationId: OrganizationId, filter: SmsEmployeeFilterKey) => [
    ...root(organizationId),
    'employeeFilter',
    filter,
  ],
  employeeTotalCount: (organizationId: OrganizationId) => [
    ...root(organizationId),
    'employeeTotalCount',
  ],
};

/** Web's invalidations after a send or a bulk send: the balance and both lists. */
export function invalidateSmsActivity(queryClient: QueryClient, organizationId: OrganizationId) {
  void queryClient.invalidateQueries({ queryKey: smsKeys.balance(organizationId) });
  void queryClient.invalidateQueries({ queryKey: smsKeys.messages(organizationId) });
  void queryClient.invalidateQueries({ queryKey: smsKeys.transactions(organizationId) });
}
