// Port of live-repo organizations/profile/subscriptions/tabs/ModulesTab.tsx: every module with
// a checkbox and its monthly rate (editable for ProsControl subscription managers), then the
// selected modules' monthly cost. Web reads the form's state through SubscriptionFormContext;
// the form is in a Portal here, so it passes the same values as props.

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';
import type { SubscriptionModuleOption } from '../../../../api/modules/organizations/subscriptions/services';
import NumberInput from '../../../../components/form/NumberInput';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatNumber, type SelectedModule } from './subscriptionFormMath';

const t = dictionary.organizationProfile.subscriptions.form;

type Props = {
  moduleValues: SubscriptionModuleOption[];
  modulesSelected: SelectedModule[];
  totalModulesMonthly: number;
  userIsProsAfrican: boolean;
  onToggle: (module: SubscriptionModuleOption) => void;
  onRateChange: (moduleId: number, rate: number | null) => void;
};

export default function ModulesTab({
  moduleValues,
  modulesSelected,
  totalModulesMonthly,
  userIsProsAfrican,
  onToggle,
  onRateChange,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View>
      {moduleValues.map((module) => {
        const isSelected = modulesSelected.some((present) => present.id === module.id);
        return (
          <View key={module.id} style={[styles.row, { borderColor: palette.divider }]}>
            <Pressable
              onPress={() => onToggle(module)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={module.name}
              style={styles.check}
            >
              <View pointerEvents="none">
                <Checkbox.Android status={isSelected ? 'checked' : 'unchecked'} />
              </View>
              <Text style={styles.flex}>{module.name}</Text>
            </Pressable>

            {userIsProsAfrican ? (
              <View style={styles.rate}>
                <NumberInput
                  label={t.labels.monthlyRate}
                  value={module.monthly_rate}
                  onChange={(rate) => onRateChange(module.id, rate)}
                />
              </View>
            ) : (
              <Text
                style={styles.amount}
                accessibilityLabel={`${t.helpTexts.monthlyRate} ${formatNumber(module.monthly_rate)}`}
              >
                {/* Web: module.monthly_rate?.toLocaleString() */}
                {module.monthly_rate === null || module.monthly_rate === undefined
                  ? ''
                  : formatNumber(module.monthly_rate)}
              </Text>
            )}
          </View>
        );
      })}

      <View style={styles.total}>
        <Text variant="titleSmall" style={styles.flex}>
          {`${t.labels.modulesMonthlyCost}:`}
        </Text>
        <Text variant="titleSmall">{formatNumber(totalModulesMonthly)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    paddingVertical: 4,
  },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  flex: { flex: 1 },
  rate: { width: 130, flexDirection: 'row' },
  amount: { textAlign: 'right', minWidth: 80 },
  total: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
});
