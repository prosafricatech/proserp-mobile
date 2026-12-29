import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../api/client';
import { stakeholdersApi } from '../../../api/modules/masters/stakeholders/services';
import type { Stakeholder, StakeholderType } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { stakeholderKeys } from './stakeholderQueries';

const t = dictionary.approvedRequisitions.purchases.quickAdd;
const types = dictionary.masters.stakeholders.types;

// The backend expects the English type names; only the labels are translated.
const TYPE_OPTIONS: { value: StakeholderType; label: string }[] = [
  { value: 'Individual', label: types.individual },
  { value: 'Group', label: types.group },
  { value: 'Sole Proprietor', label: types.soleProprietor },
  { value: 'Partnership', label: types.partnership },
  { value: 'Private Limited', label: types.privateLimited },
  { value: 'Public Liability', label: types.publicLiability },
  { value: 'Government Institution', label: types.government },
  { value: 'Non-Government Organization', label: types.ngo },
];

const schema = yup.object({
  name: yup.string().required(t.nameRequired),
  type: yup.string().required(t.typeRequired),
  email: yup.string().email(t.invalidEmail).optional(),
});

type Field = 'name' | 'type' | 'ledger_code' | 'phone' | 'tin' | 'vrn' | 'address' | 'email';

type Props = {
  createReceivable?: boolean;
  createPayable?: boolean;
  // Web displayTitle: the card's heading (default "Quick Add Client"). The subcontract form
  // passes "Add Sub Contractor".
  title?: string;
  onCancel: () => void;
  onAdded: (stakeholder: Stakeholder) => void;
  onNotice: (message: string) => void;
};

// Port of live-repo masters/stakeholders/StakeholderQuickAdd.tsx.
export default function StakeholderQuickAdd({
  createReceivable = false,
  createPayable = false,
  title,
  onCancel,
  onAdded,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<Field, string>>({
    name: '',
    type: '',
    ledger_code: '',
    phone: '',
    tin: '',
    vrn: '',
    address: '',
    email: '',
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const mutation = useMutation({
    mutationFn: () =>
      stakeholdersApi.create({
        ...values,
        type: values.type as StakeholderType,
        create_receivable: createReceivable,
        create_payable: createPayable,
      }) as Promise<{ message?: string; stakeholder: Stakeholder }>,
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      void queryClient.invalidateQueries({
        queryKey: ['master-options', organizationId, 'stakeholders'],
      });
      // The master list and every module's stakeholder options (stakeholderKeys.options).
      void queryClient.invalidateQueries({ queryKey: stakeholderKeys.all(organizationId) });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'formOptions'],
      });
      onAdded(data.stakeholder);
    },
    onError: (error) => {
      onNotice(getErrorMessage(error));
      const validation = isAxiosError(error)
        ? (error.response?.data as { validation_errors?: Record<string, string[]> })
            ?.validation_errors
        : undefined;
      if (validation) {
        const next: Partial<Record<Field, string>> = {};
        Object.entries(validation).forEach(([field, messages]) => {
          next[field as Field] = messages.join('\n');
        });
        setErrors(next);
      }
    },
  });

  const change = (field: Field) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = () => {
    try {
      schema.validateSync(
        { name: values.name, type: values.type, email: values.email || undefined },
        { abortEarly: false }
      );
    } catch (error) {
      if (error instanceof yup.ValidationError) {
        const next: Partial<Record<Field, string>> = {};
        error.inner.forEach((issue) => {
          const key = issue.path as Field;
          if (key && !next[key]) next[key] = issue.message;
        });
        setErrors(next);
      }
      return;
    }
    mutation.mutate();
  };

  const input = (field: Field, label: string, keyboardType?: 'phone-pad' | 'email-address') => (
    <View>
      <TextInput
        mode="outlined"
        label={label}
        value={values[field]}
        error={!!errors[field]}
        keyboardType={keyboardType}
        autoCapitalize={field === 'email' ? 'none' : undefined}
        onChangeText={change(field)}
      />
      {errors[field] ? <HelperText type="error">{errors[field]}</HelperText> : null}
    </View>
  );

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.content}>
        <Text variant="titleMedium" style={styles.center}>
          {title ?? t.title}
        </Text>
        {input('name', t.name)}
        <SelectInput
          label={t.type}
          options={TYPE_OPTIONS}
          value={values.type}
          error={errors.type}
          onChange={(option) => change('type')(option.value)}
        />
        {input('ledger_code', t.ledgerCode)}
        {input('phone', t.phone, 'phone-pad')}
        {input('tin', t.tin)}
        {input('vrn', t.vrn)}
        {input('address', t.address)}
        {input('email', t.email, 'email-address')}
        <View style={styles.actions}>
          <Button onPress={onCancel} disabled={mutation.isPending}>
            {t.cancel}
          </Button>
          <Button
            mode="contained"
            onPress={submit}
            loading={mutation.isPending}
            disabled={mutation.isPending}
          >
            {t.add}
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10 },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
