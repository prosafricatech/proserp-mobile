// Port of live-repo humanResources/payrollPeriods/PayrollPeriodDetails.tsx.
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { dictionary } from '../../../i18n';
import PayrollPeriodAdjustmentsTab from './tabs/PayrollPeriodAdjustmentsTab';
import PayrollPeriodAdvancesTab from './tabs/PayrollPeriodAdvancesTab';
import PayrollPeriodRunsTab from './tabs/PayrollPeriodRunsTab';
import PayrollPeriodStatutoryTab from './tabs/PayrollPeriodStatutoryTab';

const t = dictionary.hr.payrollPeriods;

type Props = {
  payrollPeriodId: number;
  payrollPeriod: PayrollPeriod;
  year: number;
  month: number;
};

const TABS = [
  { label: t.details.tabs.runs },
  { label: t.details.tabs.adjustments },
  { label: t.details.tabs.advances },
  { label: t.details.tabs.statutory },
];

export default function PayrollPeriodDetails({
  payrollPeriodId,
  payrollPeriod,
  year,
  month,
}: Props) {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <View style={styles.container}>
      {/* Mobile: web's scrollable MUI Tabs become a horizontal chip row. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {TABS.map((tab, index) => (
          <Chip
            key={tab.label}
            selected={activeTab === index}
            showSelectedCheck={false}
            mode={activeTab === index ? 'flat' : 'outlined'}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === index }}
            onPress={() => setActiveTab(index)}
          >
            {tab.label}
          </Chip>
        ))}
      </ScrollView>

      <View style={styles.body}>
        {activeTab === 0 ? (
          <PayrollPeriodRunsTab
            payrollPeriodId={payrollPeriodId}
            payrollPeriod={payrollPeriod}
            year={year}
            month={month}
          />
        ) : null}
        {activeTab === 1 ? (
          <PayrollPeriodAdjustmentsTab
            payrollPeriodId={payrollPeriodId}
            year={year}
            month={month}
          />
        ) : null}
        {activeTab === 2 ? (
          <PayrollPeriodAdvancesTab payrollPeriodId={payrollPeriodId} year={year} month={month} />
        ) : null}
        {activeTab === 3 ? (
          <PayrollPeriodStatutoryTab payrollPeriodId={payrollPeriodId} year={year} month={month} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  tabs: { gap: 8, paddingVertical: 2 },
  body: { paddingTop: 4 },
});
