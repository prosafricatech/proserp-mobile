// Port of live-repo sms/SmsSendForm.tsx (the Send SMS tab): one message to a typed list of phone
// numbers, with the recipient count, the character and segment count, and the last send's result
// for each number.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Button, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { smsApi } from '../../api/modules/sms/services';
import type { SmsSendPayload, SmsSendResponse } from '../../api/modules/sms/types';
import { useAuth } from '../../auth/AuthProvider';
import AccessNotice from '../../components/common/AccessNotice';
import InlineAlert from '../../components/common/InlineAlert';
import TextField from '../../components/form/TextField';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary, format } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';
import SmsChip from './SmsChip';
import SmsFeedback, { type SmsFeedbackMessage } from './SmsFeedback';
import {
  MAX_BODY_LENGTH,
  countSegments,
  parseRecipients,
  sendResultTone,
  statusLabel,
} from './smsFormat';
import { invalidateSmsActivity } from './smsQueries';

const t = dictionary.admin.sms.send;

const schema = yup.object({
  recipients: yup
    .string()
    .required(t.errors.recipientsRequired)
    .test(
      'has-recipient',
      t.errors.recipientsRequired,
      (value) => parseRecipients(value || '').length > 0
    ),
  body: yup
    .string()
    .required(t.errors.messageRequired)
    .max(MAX_BODY_LENGTH, format(t.errors.messageMax, { max: MAX_BODY_LENGTH })),
});

type FormValues = yup.InferType<typeof schema>;

export default function SmsSendForm() {
  const { checkOrganizationPermission } = useAuth();

  // Web: the tab shows UnauthorizedAccess without SMS_SEND.
  if (!checkOrganizationPermission(PERMISSIONS.SMS_SEND)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <SendForm />;
}

function SendForm() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [lastResult, setLastResult] = useState<SmsSendResponse | null>(null);
  const [feedback, setFeedback] = useState<SmsFeedbackMessage | null>(null);

  const { control, handleSubmit, reset, setError } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: { recipients: '', body: '' },
  });

  const body = useWatch({ control, name: 'body' }) || '';
  const recipients = useWatch({ control, name: 'recipients' }) || '';
  const recipientCount = parseRecipients(recipients).length;
  const segments = countSegments(body);

  // ---------- send (web invalidates the balance and both lists) ----------
  const sendMutation = useMutation({
    mutationFn: (payload: SmsSendPayload) => smsApi.send(payload),
    onSuccess: (data) => {
      setLastResult(data);
      if (data?.message) setFeedback({ text: data.message, variant: 'success' });
      reset();
      invalidateSmsActivity(queryClient, organizationId);
    },
    onError: (error) => {
      // Mobile: the server's field errors also show under their fields (recipients.N under
      // the recipients).
      const fieldErrors = Object.entries(getFieldErrors(error));
      const bodyError = fieldErrors.find(([field]) => field === 'body');
      const recipientsError = fieldErrors.find(([field]) => field.startsWith('recipients'));
      if (bodyError) setError('body', { type: 'server', message: bodyError[1] });
      if (recipientsError) setError('recipients', { type: 'server', message: recipientsError[1] });
      setFeedback({ text: getErrorMessage(error), variant: 'error' });
    },
  });

  const submit = () => {
    if (sendMutation.isPending) return;
    void handleSubmit((values) =>
      sendMutation.mutate({ recipients: parseRecipients(values.recipients), body: values.body })
    )();
  };

  return (
    <View style={styles.flex}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------- form ---------- */}
        <View
          style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
        >
          <TextField
            control={control}
            name="recipients"
            label={t.labels.recipients}
            placeholder={t.placeholders.recipients}
            multiline
            numberOfLines={3}
            autoCapitalize="none"
            helper={format(t.helper.recipientCount, { count: recipientCount })}
          />
          <TextField
            control={control}
            name="body"
            label={t.labels.message}
            multiline
            numberOfLines={4}
            helper={format(t.helper.characters, {
              length: body.length,
              max: MAX_BODY_LENGTH,
              segments,
            })}
          />
          <Button
            mode="contained"
            style={styles.submit}
            loading={sendMutation.isPending}
            disabled={sendMutation.isPending}
            onPress={submit}
          >
            {t.buttons.send}
          </Button>
        </View>

        {/* ---------- the last send's result ---------- */}
        {lastResult ? (
          <View style={styles.result}>
            <InlineAlert severity="info">{lastResult.message}</InlineAlert>
            {(lastResult.results ?? []).map((result) => (
              <View
                key={String(result.id ?? result.to)}
                style={[styles.resultRow, { borderColor: palette.divider }]}
              >
                <Text style={[styles.flex, { color: palette.textPrimary }]}>{result.to}</Text>
                <SmsChip label={statusLabel(result.status)} tone={sendResultTone(result.status)} />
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
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 4 },
  submit: { alignSelf: 'flex-start', marginTop: 4 },
  result: { gap: 8 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
