import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from 'react-native-paper';
import { approvalChainsApi } from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import { MODULES } from '../../../constants/modules';
import {
  DEPARTMENT_SCOPABLE_PROCESS_TYPES,
  getProcessTypes,
} from '../../../constants/processTypes';
import { dictionary } from '../../../i18n';

const t = dictionary.approvalChains.chainForm;
// CostCenterSelector withNotSpecified.
const NOT_SPECIFIED = -1;

export type ChainDraft = {
  process_type: string;
  cost_center_id: number | null;
  department_id: number | null;
  remarks: string;
};

type Props = {
  value: ChainDraft;
  onChange: (patch: Partial<ChainDraft>) => void;
  processTypeError?: string;
  // Edit mode keeps the saved cost center / department visible even if not in the lists.
  currentCostCenter?: { id: number; name: string } | null;
  currentDepartment?: { id: number; name: string } | null;
};

// The Process Type, Cost Center or Department, and Remarks fields of web
// ApprovalChainForm and EditChainDialog.
export default function ChainFields({
  value,
  onChange,
  processTypeError,
  currentCostCenter,
  currentDepartment,
}: Props) {
  const { authOrganization, organizationHasSubscribed } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const departmentScoped = DEPARTMENT_SCOPABLE_PROCESS_TYPES.includes(value.process_type);

  const processTypes = getProcessTypes(
    organizationHasSubscribed(MODULES.HUMAN_RESOURCES),
    organizationHasSubscribed(MODULES.PROJECT_MANAGEMENT),
    organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)
  ).map((type) => ({ value: type, label: type }));

  const departmentsQuery = useQuery({
    queryKey: ['approvalChains', organizationId, 'departments'],
    queryFn: approvalChainsApi.departments,
    enabled: departmentScoped,
  });

  const costCenterOptions: SelectOption[] = [
    { value: String(NOT_SPECIFIED), label: t.notSpecified },
    ...(authOrganization?.costCenters ?? []).map((center: { id: number; name: string }) => ({
      value: String(center.id),
      label: center.name,
    })),
  ];
  if (
    currentCostCenter &&
    !costCenterOptions.some((o) => o.value === String(currentCostCenter.id))
  ) {
    costCenterOptions.push({ value: String(currentCostCenter.id), label: currentCostCenter.name });
  }
  const departmentOptions: SelectOption[] = (departmentsQuery.data ?? []).map((department) => ({
    value: String(department.id),
    label: department.name,
  }));
  if (
    currentDepartment &&
    !departmentOptions.some((o) => o.value === String(currentDepartment.id))
  ) {
    departmentOptions.push({ value: String(currentDepartment.id), label: currentDepartment.name });
  }

  return (
    <View style={styles.wrap}>
      <SelectInput
        label={t.processType}
        options={processTypes}
        value={value.process_type}
        error={processTypeError}
        onChange={(option) => {
          // A chain is scoped by department or by cost center, never both.
          const scoped = DEPARTMENT_SCOPABLE_PROCESS_TYPES.includes(option.value);
          onChange({
            process_type: option.value,
            ...(scoped ? { cost_center_id: null } : { department_id: null }),
          });
        }}
      />
      {departmentScoped ? (
        <SelectInput
          label={t.department}
          options={departmentOptions}
          value={value.department_id ? String(value.department_id) : ''}
          onChange={(option) => onChange({ department_id: Number(option.value) || null })}
        />
      ) : (
        <SelectInput
          label={t.costCenter}
          options={costCenterOptions}
          value={value.cost_center_id !== null ? String(value.cost_center_id) : ''}
          onChange={(option) => onChange({ cost_center_id: Number(option.value) })}
        />
      )}
      <TextInput
        mode="outlined"
        label={t.remarks}
        multiline
        numberOfLines={2}
        value={value.remarks}
        onChangeText={(remarks) => onChange({ remarks })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
});
