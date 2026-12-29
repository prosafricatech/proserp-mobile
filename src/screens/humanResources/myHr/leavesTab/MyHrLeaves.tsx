import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SegmentedButtons } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import MyHrLeaveBalances from './leaveBalances/MyHrLeaveBalances';
import MyHrLeaveRequests from './leaveRequests/MyHrLeaveRequests';

const t = dictionary.myHr.leaves;

type LeaveSubTab = 'balances' | 'requests';

// Port of live-repo humanResources/myHr/leavesTab/MyHrLeaves.tsx.
export default function MyHrLeaves() {
  const [subTab, setSubTab] = useState<LeaveSubTab>('balances');
  return (
    <View style={styles.flex}>
      <SegmentedButtons
        style={styles.tabs}
        value={subTab}
        onValueChange={(value) => setSubTab(value as LeaveSubTab)}
        buttons={[
          { value: 'balances', label: t.leaveBalances },
          { value: 'requests', label: t.leaveRequests },
        ]}
      />
      {subTab === 'balances' ? <MyHrLeaveBalances /> : <MyHrLeaveRequests />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { marginHorizontal: 16, marginBottom: 4 },
});
