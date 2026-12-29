import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SegmentedButtons } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { LeaveRequests } from '../../leaveRequests/LeaveRequests';
import { LeaveAllocations } from './leaveAllocations/LeaveAllocations';
import type { EmployeeProfileSectionProps } from './types';

const tabs = dictionary.hr.employees.profile.tabs;

type LeaveSubTab = 'allocations' | 'requests';

// Port of live-repo employees/profile/EmployeeLeaveTab.tsx: allocations and requests sub-tabs,
// each shown only with its read permission (the tabs themselves always show, like web).
export function EmployeeLeaveTab({ employee, reFetchEmployee }: EmployeeProfileSectionProps) {
  const { checkOrganizationPermission } = useAuth();
  const [subTab, setSubTab] = useState<LeaveSubTab>('requests');

  const canViewAllocations = checkOrganizationPermission(PERMISSIONS.LEAVE_ALLOCATIONS_READ);
  const canViewRequests = checkOrganizationPermission(PERMISSIONS.LEAVE_REQUESTS_READ);

  return (
    <View style={styles.flex}>
      <SegmentedButtons
        style={styles.tabs}
        value={subTab}
        onValueChange={(value) => setSubTab(value as LeaveSubTab)}
        buttons={[
          { value: 'allocations', label: tabs.leaveAllocations },
          { value: 'requests', label: tabs.leaveRequests },
        ]}
      />
      <View style={styles.flex}>
        {subTab === 'allocations' && canViewAllocations ? (
          <LeaveAllocations employee={employee} reFetchEmployee={reFetchEmployee} />
        ) : null}
        {subTab === 'requests' && canViewRequests ? (
          <LeaveRequests employeeId={employee.id} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { marginHorizontal: 16, marginVertical: 8 },
});
