// Port of live-repo assets/depreciationRuns/DepreciationAutoRunDialogContent.tsx: the
// organization's automatic depreciation settings. Nothing is posted automatically until "Post
// depreciation automatically" is on. Every web field and rule: when to post (the month's last day,
// or a day 1–28 of the following month), the first month (required while on and before any run is
// posted), the narration, who the runs are posted as, the two notifications and who receives
// them; then the timezone the settings were saved in and the latest, next and last runs. Save
// stays disabled while web's `incomplete` holds; web shows no other validation.
// Time zones as web: the backend saves the X-Timezone the request carries (the device's, sent by
// src/api/client.ts), the dialog shows the template's `timezone`, and the last run's time shows in
// the device's local time (web: the browser's).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, RadioButton, Text } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  depreciationRunsApi,
  type DepreciationTemplate,
} from '../../../api/modules/assets/depreciationRuns/services';
import type { OrganizationUser } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import InlineAlert from '../../../components/common/InlineAlert';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import MonthInput from '../../../components/form/MonthInput';
import UsersSelector from '../../../components/form/UsersSelector';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';
import { assetKeys } from '../assetQueries';
import { dayToMonth, monthLabel, monthToDay } from './depreciationRunFormat';
import { FieldHelper, LabeledInput, SwitchRow } from './DepreciationRunParts';
import { useDepreciationTemplate } from './useDepreciationTemplate';

const t = dictionary.assets.depreciationRuns;
const a = t.autoRun;

type Timing = 'month_end' | 'day';

// Web's Form.
type Form = {
  enabled: boolean;
  timing: Timing;
  run_day: number | '';
  // YYYY-MM, or '' for none.
  start_month: string;
  narration: string;
  posting_user: OrganizationUser | null;
  notify_users: OrganizationUser[];
  notify_on_posted?: boolean;
  notify_on_skipped?: boolean;
};

// Web fills the form from the template; a template without a run day posts at the month's end.
const formFromTemplate = (template: DepreciationTemplate): Form => ({
  enabled: template.enabled,
  timing: template.run_day ? 'day' : 'month_end',
  run_day: template.run_day ?? 5,
  start_month: template.start_month ?? '',
  // Deviation: web takes the narration and the users as they come, and a missing one would break
  // its dialog; mobile starts them empty.
  narration: template.narration ?? '',
  posting_user: template.posting_user ?? null,
  notify_users: template.notify_users ?? [],
  notify_on_posted: template.notify_on_posted,
  notify_on_skipped: template.notify_on_skipped,
});

// The request field each form field sends (its server validation error shows under the field).
const SERVER_FIELDS: Partial<Record<keyof Form, string>> = {
  timing: 'run_day',
  run_day: 'run_day',
  start_month: 'start_month',
  narration: 'narration',
  posting_user: 'posting_user_id',
  notify_users: 'notify_user_ids',
};

const matches = (key: string, field: string) => key === field || key.startsWith(`${field}.`);

// A field's first server message, list fields included (notify_user_ids.0).
const errorFor = (errors: Record<string, string>, field: string) =>
  Object.entries(errors).find(([key]) => matches(key, field))?.[1];

type Props = {
  onClose: () => void;
  // The saved message, shown by the list once the dialog has closed.
  onSaved: (message: string) => void;
};

export default function DepreciationAutoRunForm({ onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // ---------- The settings (web ['depreciationTemplate']) ----------
  const templateQuery = useDepreciationTemplate();
  const template = templateQuery.data;

  const [form, setForm] = useState<Form | null>(null);
  const [syncedTemplate, setSyncedTemplate] = useState<DepreciationTemplate>();
  // Mobile: the server's validation messages under the fields.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState('');

  // Web refills the form whenever the template changes (in an effect); mobile adjusts the state
  // while rendering instead.
  if (template && template !== syncedTemplate) {
    setSyncedTemplate(template);
    setForm(formFromTemplate(template));
  }

  // ---------- Save (web save) ----------
  const save = useMutation({
    mutationFn: (values: Form) =>
      depreciationRunsApi.saveTemplate({
        enabled: values.enabled,
        run_day: values.timing === 'day' ? Number(values.run_day) : null,
        start_month: values.start_month || null,
        narration: values.narration.trim(),
        posting_user_id: values.posting_user?.id,
        notify_user_ids: values.notify_users.map((user) => user.id),
        notify_on_posted: values.notify_on_posted,
        notify_on_skipped: values.notify_on_skipped,
      }),
    onSuccess: (data) => {
      // Web prefers the server's message.
      onSaved(data?.message ?? a.messages.saved);
      void queryClient.invalidateQueries({
        queryKey: assetKeys.depreciationRuns.template(organizationId),
      });
      onClose();
    },
    onError: (error) => {
      setFieldErrors(getFieldErrors(error));
      setErrorMessage(getErrorMessage(error, t.mobile.somethingWentWrong));
    },
  });

  const update = (changes: Partial<Form>) => {
    setForm((current) => (current ? { ...current, ...changes } : current));
    // A changed field drops its server error.
    const fields = Object.keys(changes)
      .map((key) => SERVER_FIELDS[key as keyof Form])
      .filter((field): field is string => !!field);
    if (!fields.length) return;
    setFieldErrors((current) => {
      const kept = Object.entries(current).filter(
        ([key]) => !fields.some((field) => matches(key, field))
      );
      return kept.length === Object.keys(current).length ? current : Object.fromEntries(kept);
    });
  };

  // Web's rules.
  const needsStartMonth = !!form?.enabled && !template?.latest_posted_period;
  const dayInvalid =
    form?.timing === 'day' && !(Number(form.run_day) >= 1 && Number(form.run_day) <= 28);
  const incomplete =
    !form ||
    !form.narration.trim() ||
    !form.posting_user ||
    dayInvalid ||
    (needsStartMonth && !form.start_month);

  const secondary = { color: palette.textSecondary };
  const primary = { color: palette.textPrimary };

  return (
    <FormDialog
      title={a.title}
      cancelLabel={a.buttons.cancel}
      submitLabel={a.buttons.save}
      submitting={save.isPending}
      submitDisabled={incomplete}
      loading={!form && templateQuery.fetchStatus === 'fetching'}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => {
        if (form && !incomplete) save.mutate(form);
      }}
    >
      {form && template ? (
        <View style={styles.body}>
          <Text variant="bodyMedium" style={secondary}>
            {a.intro}
          </Text>

          {!template.exists ? <InlineAlert severity="info">{a.notSetUp}</InlineAlert> : null}
          {template.last_error ? (
            <InlineAlert severity="error">
              {`${a.labels.lastProblem} (${monthLabel(template.last_error_period)}): ${template.last_error}`}
            </InlineAlert>
          ) : null}

          <SwitchRow
            label={a.labels.enabled}
            value={!!form.enabled}
            onValueChange={(enabled) => update({ enabled })}
          />

          {/* Web's select of two long choices: a radio group on the phone. */}
          <View>
            <Text style={[styles.label, secondary]}>{a.labels.timing}</Text>
            <RadioButton.Group
              value={form.timing}
              onValueChange={(timing) => update({ timing: timing as Timing })}
            >
              <RadioButton.Item
                label={a.labels.monthEnd}
                value="month_end"
                position="leading"
                labelStyle={[styles.radioLabel, primary]}
                style={styles.radio}
              />
              <RadioButton.Item
                label={a.labels.dayOfNextMonth}
                value="day"
                position="leading"
                labelStyle={[styles.radioLabel, primary]}
                style={styles.radio}
              />
            </RadioButton.Group>
            <HelperText type="info">
              {form.timing === 'day' ? a.helper.dayOfNextMonth : a.helper.monthEnd}
            </HelperText>
          </View>

          {form.timing === 'day' ? (
            <LabeledInput
              label={a.labels.runDay}
              value={form.run_day === '' ? '' : String(form.run_day)}
              keyboardType="number-pad"
              invalid={dayInvalid}
              error={errorFor(fieldErrors, 'run_day')}
              onChangeText={(text) => {
                const digits = text.replace(/[^0-9]/g, '');
                update({ run_day: digits === '' ? '' : Number(digits) });
              }}
            />
          ) : null}

          <View>
            <MonthInput
              label={a.labels.startMonth}
              value={monthToDay(form.start_month)}
              onChange={(day) => update({ start_month: dayToMonth(day) })}
              monthNames={t.mobile.months}
              clearLabel={t.mobile.clearMonth}
              cancelLabel={a.buttons.cancel}
            />
            {/* Web: the field turns red while the first month is required and empty. */}
            <FieldHelper
              helper={needsStartMonth ? a.helper.startMonthRequired : a.helper.startMonth}
              error={
                errorFor(fieldErrors, 'start_month') ??
                (needsStartMonth && !form.start_month ? a.helper.startMonthRequired : undefined)
              }
            />
          </View>

          {/* The helper shows {month} as it is: users type it into the narration. */}
          <LabeledInput
            label={a.labels.narration}
            value={form.narration}
            helper={a.helper.narration}
            error={errorFor(fieldErrors, 'narration')}
            onChangeText={(narration) => update({ narration })}
          />

          <UsersSelector
            label={a.labels.postedAs}
            value={form.posting_user}
            error={errorFor(fieldErrors, 'posting_user_id')}
            onChange={(posting_user) => update({ posting_user })}
          />

          <View>
            <SwitchRow
              label={a.labels.notifyPosted}
              value={!!form.notify_on_posted}
              onValueChange={(notify_on_posted) => update({ notify_on_posted })}
            />
            <SwitchRow
              label={a.labels.notifySkipped}
              value={!!form.notify_on_skipped}
              onValueChange={(notify_on_skipped) => update({ notify_on_skipped })}
            />
          </View>

          <View style={styles.tight}>
            <UsersSelector
              multiple
              label={a.labels.notifyUsers}
              value={form.notify_users}
              error={errorFor(fieldErrors, 'notify_user_ids')}
              onChange={(notify_users) => update({ notify_users })}
            />
            <Text variant="bodySmall" style={secondary}>
              {a.helper.notifyUsers}
            </Text>
          </View>

          <Text variant="bodySmall" style={secondary}>
            {format(a.helper.timezone, { timezone: template.timezone ?? '' })}
          </Text>

          <View style={styles.tight}>
            <Text variant="bodyMedium" style={primary}>
              {`${a.labels.latestPosted}: ${monthLabel(template.latest_posted_period)}`}
            </Text>
            {form.enabled ? (
              <Text variant="bodyMedium" style={primary}>
                {`${a.labels.nextMonth}: ${monthLabel(template.next_period)}`}
              </Text>
            ) : null}
            <Text variant="bodyMedium" style={primary}>
              {`${a.labels.lastRun}: ${
                template.last_run_at ? dayjs(template.last_run_at).format('DD MMM YYYY HH:mm') : '-'
              }`}
            </Text>
          </View>
        </View>
      ) : isUnavailableOffline(templateQuery) ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : templateQuery.isError ? (
        // Deviation: web keeps its placeholder when the settings fail to load; mobile says why
        // and offers a retry.
        <ErrorState error={templateQuery.error} onRetry={() => void templateQuery.refetch()} />
      ) : null}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 2 },
  radio: { paddingHorizontal: 0, minHeight: 44 },
  radioLabel: { textAlign: 'left' },
  tight: { gap: 4 },
});
