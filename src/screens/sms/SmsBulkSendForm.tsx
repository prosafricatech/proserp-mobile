// Port of live-repo sms/SmsBulkSendForm.tsx (the Bulk Send tab): one message template sent to
// stakeholder groups, chosen stakeholders or all of them, employees (SmsEmployeeFilterPicker)
// and raw "phone,name" lines, with the {name}, {phone}, {email} and {gender} placeholders, and
// the last send's skipped recipients.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Button, Checkbox, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { stakeholderGroupsApi } from '../../api/modules/masters/stakeholderGroups/services';
import { stakeholdersApi } from '../../api/modules/masters/stakeholders/services';
import type { Id } from '../../api/modules/masters/types';
import { smsApi } from '../../api/modules/sms/services';
import type { SmsBulkSendPayload, SmsBulkSendResponse } from '../../api/modules/sms/types';
import { useAuth } from '../../auth/AuthProvider';
import AccessNotice from '../../components/common/AccessNotice';
import InlineAlert from '../../components/common/InlineAlert';
import TextField from '../../components/form/TextField';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import MultiSelect, { type MultiOption } from '../../components/form/MultiSelect';
import SmsChip from './SmsChip';
import SmsEmployeeFilterPicker, {
  EMPTY_EMPLOYEE_SELECTION,
  type SmsEmployeeSelection,
} from './SmsEmployeeFilterPicker';
import SmsFeedback, { type SmsFeedbackMessage } from './SmsFeedback';
import { BULK_PLACEHOLDERS, MAX_BODY_LENGTH, parseRawRecipients } from './smsFormat';
import { useStakeholderOptionsQuery } from '../masters/stakeholders/stakeholderQueries';
import { invalidateSmsActivity, smsKeys } from './smsQueries';

const t = dictionary.admin.sms.bulk;

const schema = yup.object({
  rawRecipients: yup.string().default(''),
  body: yup.string().required(t.errors.templateRequired).max(MAX_BODY_LENGTH, t.errors.templateMax),
});

type FormValues = yup.InferType<typeof schema>;

export default function SmsBulkSendForm() {
  const { checkOrganizationPermission } = useAuth();

  // Web: the tab shows UnauthorizedAccess without SMS_SEND.
  if (!checkOrganizationPermission(PERMISSIONS.SMS_SEND)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <BulkSendForm />;
}

function BulkSendForm() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [selectedGroups, setSelectedGroups] = useState<Id[]>([]);
  const [selectedStakeholders, setSelectedStakeholders] = useState<Id[]>([]);
  const [allStakeholders, setAllStakeholders] = useState(false);
  const [employeeSelection, setEmployeeSelection] =
    useState<SmsEmployeeSelection>(EMPTY_EMPLOYEE_SELECTION);
  const [lastResult, setLastResult] = useState<SmsBulkSendResponse | null>(null);
  const [feedback, setFeedback] = useState<SmsFeedbackMessage | null>(null);

  // ---------- stakeholder groups (web ['stakeholder-groups-options']) ----------
  const groupsQuery = useQuery({
    queryKey: smsKeys.stakeholderGroupOptions(organizationId),
    queryFn: stakeholderGroupsApi.listAll,
  });
  const groupOptions: MultiOption<Id>[] = useMemo(
    () =>
      (Array.isArray(groupsQuery.data) ? groupsQuery.data : []).map((group) => ({
        value: group.id,
        label: `${group.name} (${group.stakeholders_count ?? 0})`,
      })),
    [groupsQuery.data]
  );

  // ---------- stakeholders (web StakeholderSelectProvider, type 'all') ----------
  const stakeholdersQuery = useStakeholderOptionsQuery('all');
  // Web lists a stakeholder by name, finds it by name and phone, and shows its name on the chip.
  const stakeholderOptions: MultiOption<Id>[] = useMemo(
    () =>
      (stakeholdersQuery.data ?? []).map((stakeholder) => ({
        value: stakeholder.id,
        label: `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`,
        chipLabel: stakeholder.name,
      })),
    [stakeholdersQuery.data]
  );

  // ---------- the stakeholder total for the "send to all" warning ----------
  // Web ['sms-stakeholder-total-count']: one stakeholder a page, for its `total`.
  const stakeholderTotalQuery = useQuery({
    queryKey: smsKeys.stakeholderTotalCount(organizationId),
    queryFn: () => stakeholdersApi.list({ page: 1, limit: 1, keyword: '' }),
    enabled: allStakeholders,
  });

  // ---------- form ----------
  const { control, handleSubmit, reset, setError } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: { rawRecipients: '', body: '' },
  });
  const body = useWatch({ control, name: 'body' }) || '';

  // ---------- bulk send (web invalidates the balance and both lists) ----------
  const bulkSendMutation = useMutation({
    mutationFn: (payload: SmsBulkSendPayload) => smsApi.bulkSend(payload),
    onSuccess: (data) => {
      setLastResult(data);
      if (data?.message) {
        setFeedback({ text: data.message, variant: data.results?.length ? 'success' : 'warning' });
      }
      reset();
      // Deviation: after this reset web's stakeholder and employee pickers keep showing their
      // old choices; mobile's pickers show the cleared ones.
      setSelectedGroups([]);
      setSelectedStakeholders([]);
      setAllStakeholders(false);
      setEmployeeSelection(EMPTY_EMPLOYEE_SELECTION);
      invalidateSmsActivity(queryClient, organizationId);
    },
    onError: (error) => {
      // Mobile: the server's field errors also show under their fields (recipients.N under the
      // raw recipients).
      const fieldErrors = Object.entries(getFieldErrors(error));
      const bodyError = fieldErrors.find(([field]) => field === 'body');
      const recipientsError = fieldErrors.find(([field]) => field.startsWith('recipients'));
      if (bodyError) setError('body', { type: 'server', message: bodyError[1] });
      if (recipientsError) {
        setError('rawRecipients', { type: 'server', message: recipientsError[1] });
      }
      setFeedback({ text: getErrorMessage(error), variant: 'error' });
    },
  });

  const submit = () => {
    if (bulkSendMutation.isPending) return;
    void handleSubmit((values) => {
      const rawRecipients = parseRawRecipients(values.rawRecipients ?? '');

      if (
        selectedGroups.length === 0 &&
        selectedStakeholders.length === 0 &&
        !allStakeholders &&
        employeeSelection.employeeIds.length === 0 &&
        !employeeSelection.allEmployees &&
        rawRecipients.length === 0
      ) {
        setFeedback({ text: t.messages.selectAtLeastOne, variant: 'error' });
        return;
      }

      // WEB-QUIRK: the chosen stakeholders are sent even when "send to all stakeholders" is
      // ticked (the picker is only disabled); kept.
      bulkSendMutation.mutate({
        group_ids: selectedGroups,
        stakeholder_ids: selectedStakeholders,
        all_stakeholders: allStakeholders,
        employee_ids: employeeSelection.employeeIds,
        all_employees: employeeSelection.allEmployees,
        recipients: rawRecipients,
        body: values.body,
      });
    })();
  };

  const results = lastResult?.results ?? [];
  const skipped = lastResult?.skipped ?? [];

  return (
    <View style={styles.flex}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
        >
          {/* ---------- stakeholders ---------- */}
          <MultiSelect
            label={t.labels.stakeholderGroups}
            options={groupOptions}
            value={selectedGroups}
            onChange={setSelectedGroups}
            loading={groupsQuery.isLoading}
          />
          <View
            pointerEvents={allStakeholders ? 'none' : 'auto'}
            style={allStakeholders ? styles.disabled : undefined}
          >
            <MultiSelect
              label={t.labels.individualStakeholders}
              options={stakeholderOptions}
              value={selectedStakeholders}
              onChange={setSelectedStakeholders}
              loading={stakeholdersQuery.isLoading}
              disabled={allStakeholders}
            />
          </View>
          <Checkbox.Item
            mode="android"
            position="leading"
            label={t.labels.sendToAllStakeholders}
            status={allStakeholders ? 'checked' : 'unchecked'}
            onPress={() => setAllStakeholders((current) => !current)}
            style={styles.checkboxItem}
            labelStyle={styles.checkboxLabel}
          />
          {allStakeholders ? (
            <InlineAlert severity="warning">
              {stakeholderTotalQuery.isFetching
                ? t.alerts.checkingStakeholders
                : format(t.alerts.allStakeholders, {
                    total: stakeholderTotalQuery.data?.total ?? '?',
                  })}
            </InlineAlert>
          ) : null}

          {/* ---------- employees ---------- */}
          <Text style={[styles.heading, { color: palette.textSecondary }]}>
            {t.labels.employeesHeading}
          </Text>
          <SmsEmployeeFilterPicker value={employeeSelection} onChange={setEmployeeSelection} />

          {/* ---------- raw recipients and the template ---------- */}
          <View style={styles.spaced}>
            <TextField
              control={control}
              name="rawRecipients"
              label={t.labels.rawRecipients}
              placeholder={t.placeholders.rawRecipients}
              multiline
              numberOfLines={3}
              autoCapitalize="none"
            />
          </View>
          <View style={styles.placeholders}>
            <Text style={{ color: palette.textSecondary }}>{t.labels.placeholdersLabel}</Text>
            {BULK_PLACEHOLDERS.map((placeholder) => (
              <SmsChip key={placeholder} label={`{${placeholder}}`} />
            ))}
          </View>
          <TextField
            control={control}
            name="body"
            label={t.labels.messageTemplate}
            placeholder={t.placeholders.messageTemplate}
            multiline
            numberOfLines={4}
            helper={format(t.helper.characters, { length: body.length })}
          />
          <Button
            mode="contained"
            style={styles.submit}
            loading={bulkSendMutation.isPending}
            disabled={bulkSendMutation.isPending}
            onPress={submit}
          >
            {t.buttons.send}
          </Button>
        </View>

        {/* ---------- the last send's result ---------- */}
        {lastResult ? (
          <View style={styles.result}>
            <InlineAlert severity="info">
              {format(t.alerts.result, {
                message: lastResult.message ?? '',
                sent: results.length,
                skipped: skipped.length,
              })}
            </InlineAlert>
            {skipped.map((recipient, index) => (
              <View
                // The skipped rows have no id (web keys them by index too).
                key={index}
                style={[styles.skippedRow, { borderColor: palette.divider }]}
              >
                <Text style={{ color: palette.textPrimary }}>{recipient.name || recipient.to}</Text>
                <Text style={{ color: palette.textSecondary }}>{recipient.reason}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </KeyboardAwareScrollView>

      <SmsFeedback feedback={feedback} onDismiss={() => setFeedback(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  disabled: { opacity: 0.5 },
  checkboxItem: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
  heading: { fontFamily: fonts.semiBold, fontSize: 14, marginTop: 4 },
  spaced: { marginTop: 4 },
  placeholders: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  submit: { alignSelf: 'flex-start' },
  result: { gap: 8 },
  skippedRow: {
    minHeight: 44,
    paddingVertical: 6,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
