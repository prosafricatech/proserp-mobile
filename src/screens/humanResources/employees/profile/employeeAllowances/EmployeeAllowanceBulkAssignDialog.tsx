import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Checkbox,
  Chip,
  Icon,
  Modal,
  Portal,
  Searchbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../../api/client';
import { allowanceTypesApi } from '../../../../../api/modules/humanResources/allowanceTypes/services';
import { departmentsApi } from '../../../../../api/modules/humanResources/departments/services';
import { designationsApi } from '../../../../../api/modules/humanResources/designations/services';
import {
  employeeAllowancesApi,
  type BulkAssignResponse,
} from '../../../../../api/modules/humanResources/employeeAllowances/services';
import { costCentersApi } from '../../../../../api/modules/masters/costCenters/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import HrDecisionDialog from '../../../HrDecisionDialog';

const t = dictionary.hr.employeeAllowances.bulkAssign;

type Option = { id: number; label: string };

// Mobile stand-in for MUI <Autocomplete multiple disableCloseOnSelect>: chips for the picked
// values and a full-screen, searchable checkbox list.
function OptionMultiSelect({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: Option[];
  value: Option[];
  disabled?: boolean;
  onChange: (value: Option[]) => void;
}) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const isSelected = (option: Option) => value.some((v) => v.id === option.id);
  const toggle = (option: Option) =>
    onChange(isSelected(option) ? value.filter((v) => v.id !== option.id) : [...value, option]);

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.selector, { borderColor: palette.divider, opacity: disabled ? 0.6 : 1 }]}
      >
        {value.length ? (
          <View style={styles.chips}>
            {value.map((option) => (
              <Chip key={option.id} compact onClose={disabled ? undefined : () => toggle(option)}>
                {option.label}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>{label}</Text>
        )}
        <Icon source="chevron-down" size={20} color={palette.textSecondary} />
      </Pressable>
      <Portal>
        <Modal
          visible={open}
          onDismiss={() => setOpen(false)}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.paper }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={() => setOpen(false)} />
              <Appbar.Content title={label} />
            </Appbar.Header>
            <Searchbar
              placeholder={dictionary.masters.common.search}
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={(option) => String(option.id)}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Checkbox.Item
                  label={item.label}
                  status={isSelected(item) ? 'checked' : 'unchecked'}
                  onPress={() => toggle(item)}
                  position="leading"
                  labelStyle={styles.option}
                />
              )}
            />
          </SafeAreaView>
        </Modal>
      </Portal>
    </View>
  );
}

const listOf = <T,>(result: unknown): T[] =>
  Array.isArray(result) ? result : ((result as { data?: T[] } | null)?.data ?? []);

/**
 * Port of live-repo employees/profile/employeeAllowances/EmployeeAllowanceBulkAssignDialog.tsx.
 * Assign one standing allowance to every active employee matching the chosen departments /
 * designations / cost centers. "Preview" (dry run) lists who would receive it — and who would be
 * skipped for already holding the same allowance type for an overlapping period — before saving.
 * Web opens it from the employees list action tail (EmployeeActionTail); render it while open.
 */
export function EmployeeAllowanceBulkAssignDialog({ onClose }: { onClose: () => void }) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();

  const [allowanceType, setAllowanceType] = useState<Option | null>(null);
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Option[]>([]);
  const [designations, setDesignations] = useState<Option[]>([]);
  const [costCenters, setCostCenters] = useState<Option[]>([]);
  const [preview, setPreview] = useState<BulkAssignResponse | null>(null);
  const [done, setDone] = useState<BulkAssignResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Option lists ----
  const { data: typeOptions = [] } = useQuery({
    queryKey: ['humanResources', organizationId, 'allowanceTypes', 'options'],
    queryFn: () => allowanceTypesApi.list({ page: 1, limit: 200 }),
    select: (result): Option[] =>
      (result.data || []).map((type) => ({ id: type.id, label: type.name })),
  });
  const { data: departmentOptions = [] } = useQuery({
    queryKey: ['humanResources', organizationId, 'departments', 'options', 500],
    queryFn: () => departmentsApi.list({ page: 1, limit: 500 }),
    select: (result): Option[] => (result.data || []).map((d) => ({ id: d.id, label: d.name })),
  });
  const { data: designationOptions = [] } = useQuery({
    queryKey: ['humanResources', organizationId, 'designations', 'options', 500],
    queryFn: () => designationsApi.list({ page: 1, limit: 500 }),
    select: (result): Option[] => (result.data || []).map((d) => ({ id: d.id, label: d.title })),
  });
  const { data: costCenterOptions = [] } = useQuery({
    queryKey: ['masters', organizationId, 'costCenters', 'all'],
    queryFn: () => costCentersApi.listAll(),
    select: (result): Option[] =>
      listOf<{ id: number | string; name: string }>(result).map((c) => ({
        id: Number(c.id),
        label: c.name,
      })),
  });

  const hasFilter = departments.length + designations.length + costCenters.length > 0;
  const canSubmit = !!allowanceType && Number(amount) > 0 && !!from && hasFilter;

  // ---- Preview (dry run) / assign ----
  const mutation = useMutation({
    mutationFn: (dryRun: boolean) =>
      employeeAllowancesApi.bulkAssign({
        allowance_type_id: allowanceType?.id,
        amount: Number(amount),
        effective_from: from ? dayjs(from).format('YYYY-MM-DD') : undefined,
        effective_to: to ? dayjs(to).format('YYYY-MM-DD') : null,
        department_ids: departments.map((o) => o.id),
        designation_ids: designations.map((o) => o.id),
        cost_center_ids: costCenters.map((o) => o.id),
        dry_run: dryRun,
      }),
    onSuccess: (response) => {
      if (response.dry_run) {
        setPreview(response);
      } else {
        setDone(response);
        setPreview(null);
        void queryClient.invalidateQueries({
          queryKey: ['humanResources', organizationId, 'employeeAllowances'],
        });
      }
    },
    onError: (error) =>
      setErrorMessage(
        getErrorMessage(error, dictionary.hr.profileSectionsCommon.somethingWentWrong)
      ),
  });

  // Any change to the inputs invalidates a previous preview.
  const edit =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPreview(null);
    };

  const assignLabel = preview?.assigned
    ? t.assignCount.replace('{count}', String(preview.assigned))
    : t.assign;

  return (
    <HrDecisionDialog
      title={t.title}
      cancelLabel={t.close}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={
        done
          ? []
          : [
              {
                label: t.preview,
                color: palette.info,
                disabled: !canSubmit,
                onPress: () => mutation.mutate(true),
              },
              {
                label: assignLabel,
                color: palette.primary,
                disabled: !canSubmit || !preview || preview.assigned === 0,
                onPress: () => mutation.mutate(false),
              },
            ]
      }
    >
      <View pointerEvents={done ? 'none' : 'auto'} style={styles.fields}>
        <SelectInput
          label={t.allowanceType}
          options={typeOptions.map((o) => ({ value: String(o.id), label: o.label }))}
          value={allowanceType ? String(allowanceType.id) : ''}
          onChange={(option) =>
            edit(setAllowanceType)(typeOptions.find((o) => String(o.id) === option.value) ?? null)
          }
        />
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{t.amount}</Text>
          <TextInput
            mode="outlined"
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            keyboardType="decimal-pad"
            accessibilityLabel={t.amount}
            disabled={!!done}
            // WEB-QUIRK kept: the shown value is Number(amount).toLocaleString(), so a trailing
            // "." disappears while typing.
            value={amount ? Number(amount).toLocaleString('en-US') : ''}
            onChangeText={(text) => edit(setAmount)(text.replace(/[^0-9.]/g, ''))}
          />
        </View>
        <DateTimeInput
          label={t.effectiveFrom}
          withTime={false}
          value={from}
          onChange={edit(setFrom)}
        />
        <DateTimeInput
          label={t.effectiveToOptional}
          withTime={false}
          value={to}
          minDate={from}
          clearLabel={dictionary.processApproval.clearDate}
          onChange={edit(setTo)}
        />

        <Text style={[styles.subtitle, { color: palette.textPrimary }]}>
          {t.assignToEmployeesIn}
        </Text>
        <OptionMultiSelect
          label={t.departments}
          options={departmentOptions}
          value={departments}
          disabled={!!done}
          onChange={edit(setDepartments)}
        />
        <OptionMultiSelect
          label={t.designations}
          options={designationOptions}
          value={designations}
          disabled={!!done}
          onChange={edit(setDesignations)}
        />
        <OptionMultiSelect
          label={t.costCenters}
          options={costCenterOptions}
          value={costCenters}
          disabled={!!done}
          onChange={edit(setCostCenters)}
        />
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {t.filtersHint}
        </Text>
      </View>

      {preview ? (
        <View
          style={[styles.alert, { borderColor: preview.assigned ? palette.info : palette.warning }]}
        >
          <Text style={{ color: palette.textPrimary }}>{preview.message}</Text>
          {preview.assigned && preview.assigned > 0 ? (
            <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
              {(preview.employees ?? []).join(', ')}
            </Text>
          ) : null}
          {preview.skipped && preview.skipped > 0 ? (
            <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
              {`${t.alreadyHave} ${(preview.skipped_employees ?? []).join(', ')}`}
            </Text>
          ) : null}
        </View>
      ) : null}
      {done ? (
        <View style={[styles.alert, { borderColor: palette.success }]}>
          <Text style={{ color: palette.textPrimary }}>{done.message}</Text>
        </View>
      ) : null}
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fields: { gap: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  subtitle: { fontFamily: fonts.semiBold, fontSize: 14 },
  outline: { borderRadius: 10 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    minHeight: 48,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  search: { margin: 12 },
  option: { textAlign: 'left' },
  alert: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 8, padding: 12, gap: 8 },
});
