import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import * as yup from 'yup';
import { banksApi } from '../../../../api/modules/masters/banks/services';
import type { Bank } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bankReconciliationKeys, responseMessage } from '../bankReconciliationQueries';

const t = dictionary.accounts.forms.bankReconciliation.quickAddBank;

type BankFormData = { name: string; short_name?: string | null; swift_code?: string | null };

const schema = yup.object({
  name: yup.string().required(t.errors.validation.nameRequired),
  short_name: yup.string().nullable(),
  swift_code: yup.string().nullable(),
});

type Props = {
  onCancel: () => void;
  // Web onCreated: the form selects the new bank.
  onCreated: (bank: Bank) => void;
  // Web snackbars; the form shows them because this section sits inside its dialog.
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/bankReconciliation/forms/QuickAddBank.tsx: shown inside the bank
// account form in place of the bank picker.
export default function QuickAddBank({ onCancel, onCreated, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const { control, handleSubmit } = useForm<BankFormData>({
    resolver: yupResolver(schema) as unknown as Resolver<BankFormData>,
    defaultValues: { name: '', short_name: '', swift_code: '' },
  });

  // ---- Add bank (POST /masters/banks) ----
  const addBankMutation = useMutation({
    mutationFn: (data: BankFormData) => banksApi.create(data) as Promise<{ data: Bank }>,
    onSuccess: (response) => {
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.banks(organizationId),
      });
      // The Banks master list and the shared bank picker show the new bank too.
      void queryClient.invalidateQueries({ queryKey: ['masters', organizationId, 'banks'] });
      void queryClient.invalidateQueries({ queryKey: ['master-options', organizationId, 'banks'] });
      onNotice(t.messages.createSuccess);
      onCreated(response.data);
    },
    onError: (error) => onNotice(responseMessage(error, t.messages.createFailed)),
  });

  return (
    <View style={[styles.box, { borderColor: palette.divider }]}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>
      <TextField control={control} name="name" label={t.labels.name} />
      <TextField control={control} name="short_name" label={t.labels.shortName} />
      <TextField control={control} name="swift_code" label={t.labels.swiftCode} />
      <View style={styles.actions}>
        <Button onPress={onCancel} disabled={addBankMutation.isPending}>
          {t.buttons.cancel}
        </Button>
        <Button
          mode="contained"
          loading={addBankMutation.isPending}
          disabled={addBankMutation.isPending}
          onPress={() => void handleSubmit((data) => addBankMutation.mutate(data))()}
        >
          {t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 2, marginBottom: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center', marginBottom: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
