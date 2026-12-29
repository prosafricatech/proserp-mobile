import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Checkbox, HelperText, TextInput } from 'react-native-paper';
import { approvalChainsApi } from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

const t = dictionary.approvalChains.levelDialog;

export type LevelDraft = {
  role_id: number | null;
  role: { id: number; name: string } | null;
  label: string;
  remarks: string;
  can_finalize: number;
  can_override: number;
};

export type LevelErrors = Partial<Record<'role_id' | 'label', string>>;

export const emptyLevel: LevelDraft = {
  role_id: null,
  role: null,
  label: '',
  remarks: '',
  can_finalize: 0,
  can_override: 0,
};

// Both web level forms require a role and a label.
export const validateLevel = (level: LevelDraft): LevelErrors => {
  const errors: LevelErrors = {};
  if (!level.role_id) errors.role_id = t.roleRequired;
  if (!level.label.trim()) errors.label = t.labelRequired;
  return errors;
};

export const useOrganizationRoles = () => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  return useQuery({
    queryKey: ['approvalChains', organizationId, 'roles'],
    queryFn: () => approvalChainsApi.roles(organizationId!),
    enabled: !!organizationId,
  });
};

type Props = {
  value: LevelDraft;
  errors: LevelErrors;
  onChange: (patch: Partial<LevelDraft>) => void;
  // ApprovalChainLevelDialog's "Position" picker sits between the label and the remarks.
  children?: React.ReactNode;
};

// The Role / Label / Remarks / Can Finalize / Can Override fields shared by
// ApprovalChainsItemForm and ApprovalChainLevelDialog.
export default function LevelFields({ value, errors, onChange, children }: Props) {
  const rolesQuery = useOrganizationRoles();
  const roleOptions = (rolesQuery.data ?? []).map((role) => ({
    value: String(role.id),
    label: role.name,
  }));
  if (value.role && !roleOptions.some((option) => option.value === String(value.role?.id))) {
    roleOptions.unshift({ value: String(value.role.id), label: value.role.name });
  }

  return (
    <View style={styles.wrap}>
      {rolesQuery.isFetching && !rolesQuery.data ? (
        <ActivityIndicator />
      ) : (
        <SelectInput
          label={t.role}
          options={roleOptions}
          value={value.role_id ? String(value.role_id) : ''}
          error={errors.role_id}
          onChange={(option) =>
            onChange({
              role_id: Number(option.value),
              role: { id: Number(option.value), name: option.label },
            })
          }
        />
      )}
      <View>
        <TextInput
          mode="outlined"
          label={t.label}
          value={value.label}
          error={!!errors.label}
          onChangeText={(label) => onChange({ label })}
        />
        {errors.label ? <HelperText type="error">{errors.label}</HelperText> : null}
      </View>
      {children}
      <TextInput
        mode="outlined"
        label={t.remarks}
        multiline
        numberOfLines={2}
        value={value.remarks}
        onChangeText={(remarks) => onChange({ remarks })}
      />
      <View style={styles.checks}>
        <Checkbox.Item
          label={t.canFinalize}
          status={value.can_finalize === 1 ? 'checked' : 'unchecked'}
          position="leading"
          style={styles.check}
          onPress={() => onChange({ can_finalize: value.can_finalize === 1 ? 0 : 1 })}
        />
        <Checkbox.Item
          label={t.canOverride}
          status={value.can_override === 1 ? 'checked' : 'unchecked'}
          position="leading"
          style={styles.check}
          onPress={() => onChange({ can_override: value.can_override === 1 ? 0 : 1 })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  checks: { flexDirection: 'row', flexWrap: 'wrap' },
  check: { paddingHorizontal: 0, paddingVertical: 0 },
});
