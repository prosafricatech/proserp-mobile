import type React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Switch, Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { RecurringAlert } from './recurringInputs';
import RecurringScheduleFields from './RecurringScheduleFields';
import type { ScheduleForm } from './recurringUtils';

const t = dictionary.accounts.recurringTransactions.form;

export type ScheduleModeSectionProps = {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  form: ScheduleForm;
  setForm: React.Dispatch<React.SetStateAction<ScheduleForm>>;
  // Suggested schedule name when it is first switched on.
  narration?: string;
  // Editing an existing transaction never turns it into a schedule.
  hidden?: boolean;
};

// Port of live-repo accounts/recurringTransactions/ScheduleModeSection.tsx. Sits at the bottom of
// the journal, payment, receipt and transfer forms. When switched on, submitting the form creates
// a schedule from what was entered (recurringTransactionsApi.create(buildScheduleBody(...)))
// instead of posting the transaction now. Hidden without RECURRING_TRANSACTIONS_CREATE.
export default function ScheduleModeSection({
  enabled,
  onEnabledChange,
  form,
  setForm,
  narration,
  hidden,
}: ScheduleModeSectionProps) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();

  if (hidden || !checkOrganizationPermission([PERMISSIONS.RECURRING_TRANSACTIONS_CREATE])) {
    return null;
  }

  const toggle = (checked: boolean) => {
    onEnabledChange(checked);
    if (checked && !form.name && narration) {
      setForm((current) => ({ ...current, name: narration.slice(0, 255) }));
    }
  };

  return (
    <View style={styles.container}>
      <Divider style={styles.divider} />
      <View style={styles.switchRow}>
        <Switch value={enabled} accessibilityLabel={t.scheduleMode.toggle} onValueChange={toggle} />
        <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>
          {t.scheduleMode.toggle}
        </Text>
      </View>
      {enabled ? (
        <>
          <RecurringAlert tone="info">{t.scheduleMode.info}</RecurringAlert>
          <RecurringScheduleFields form={form} setForm={setForm} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  divider: { marginVertical: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  switchLabel: { flex: 1 },
});
