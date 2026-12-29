import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useEffect, useMemo, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  employeeName,
  employeesApi,
  type Employee,
  type EmployeePayload,
} from '../../../api/modules/humanResources/employees/services';
import { costCentersApi } from '../../../api/modules/masters/costCenters/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import AmountField from '../../../components/form/AmountField';
import DateField from '../../../components/form/DateField';
import SelectField, { type SelectOption } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';
import EmployeeSelectField from './EmployeeSelectField';
import { useAllEmployees } from './EmployeeSelector';
import { useAllDepartments, useAllDesignations, useEmployeesKey } from './employeesShared';

const t = dictionary.hr.employees;
const f = t.form;

// Option values; labels come from the dictionary (web getOptions).
const GENDER_OPTIONS: SelectOption[] = [
  { label: t.options.gender.male, value: 'male' },
  { label: t.options.gender.female, value: 'female' },
];
const EMPLOYMENT_OPTIONS: SelectOption[] = [
  { label: t.employmentTypes.full_time, value: 'full_time' },
  { label: t.employmentTypes.part_time, value: 'part_time' },
  { label: t.employmentTypes.casual, value: 'casual' },
  { label: t.employmentTypes.contractual, value: 'contractual' },
  { label: t.employmentTypes.special_task, value: 'special_task' },
  { label: t.employmentTypes.permanent, value: 'permanent' },
  { label: t.employmentTypes.specific_term, value: 'specific_term' },
];
const RESIDENCE_STATUS_OPTIONS: SelectOption[] = [
  { label: t.residenceStatuses.resident, value: 'resident' },
  { label: t.residenceStatuses.non_resident, value: 'non_resident' },
];
const CONTRACT_TYPE_OPTIONS: SelectOption[] = [
  { label: t.contractTypes.permanent, value: 'permanent' },
  { label: t.contractTypes.fixed_term, value: 'fixed_term' },
  { label: t.contractTypes.probation, value: 'probation' },
  { label: t.contractTypes.specified, value: 'specified' },
];

// Selects keep the id as a string ('' = none); the payload converts them back.
type FormValues = {
  employee_number: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  gender: string;
  email: string;
  phone_number: string;
  address: string;
  date_of_birth: string;
  national_id: string;
  passport_number: string;
  tin: string;
  residence_status: string;
  department_id: string;
  cost_center_id: string;
  manager_id: string;
  payable_ledger_id: string;
  create_payable: boolean;
  payable_ledger_name: string;
  employment_type: string;
  join_date: string;
  designation_id: string;
  basic_salary: string;
  contract_start_date: string | null;
  contract_type: string;
  reason: string;
  user_id: string;
};

const schema = yup.object({
  employee_number: yup.string().nullable(),
  first_name: yup.string().required(f.errors.firstNameRequired).max(100),
  middle_name: yup.string().nullable().max(100),
  last_name: yup.string().required(f.errors.lastNameRequired).max(100),
  gender: yup.string().required(f.errors.genderRequired),
  email: yup.string().email(f.errors.invalidEmail).nullable(),
  phone_number: yup.string().nullable(),
  address: yup.string().nullable(),
  date_of_birth: yup.string().nullable(),
  national_id: yup.string().nullable().max(50),
  passport_number: yup.string().nullable().max(50),
  tin: yup.string().nullable().max(50),
  residence_status: yup.string().nullable(),
  department_id: yup.string().nullable(),
  cost_center_id: yup.string().nullable(),
  manager_id: yup.string().nullable(),
  payable_ledger_id: yup.string().nullable(),
  create_payable: yup.boolean().optional(),
  payable_ledger_name: yup.string().nullable().optional(),
  employment_type: yup.string().required(f.errors.fieldRequired),
  join_date: yup.string().nullable(),
  // WEB-QUIRK kept: the designation Controller has rules={{ required }}, but rules are
  // ignored when a yup resolver is set, so web never actually requires a designation.
  designation_id: yup.string().nullable(),
  basic_salary: yup
    .number()
    .nullable()
    .transform((_, val) =>
      val === '' || val === undefined || val === null ? null : Number(String(val))
    )
    .min(0, f.errors.salaryMin)
    .typeError(f.errors.salaryNumber),
  contract_start_date: yup.string().nullable(),
  contract_type: yup.string().nullable(),
  reason: yup.string().nullable().optional(),
  user_id: yup.string().nullable(),
});

// Web formatDateToAPI (kept byte-for-byte, including dayjs' SSSSSS).
const formatDateToAPI = (date: string | null | undefined): string | null => {
  if (!date) return null;
  return dayjs(date).format('YYYY-MM-DD[T]HH:mm:ss.SSSSSS[Z]');
};

const getNormalizedDate = (date?: string | null) => (date ? dayjs(date).format('YYYY-MM-DD') : '');

const idText = (value?: number | null) => (value ? String(value) : '');
const toId = (value?: string | null) => (value ? Number(value) : null);

const defaultValuesFor = (employee?: Employee | null): FormValues => {
  const contract = employee?.active_contract;
  const normalizedContractStartDate = getNormalizedDate(
    contract?.start_date || employee?.contract_start_date
  );
  const salary = contract?.basic_salary ?? employee?.basic_salary ?? null;
  return {
    employee_number: employee?.employee_number || '',
    first_name: employee?.first_name || '',
    middle_name: employee?.middle_name || '',
    last_name: employee?.last_name || '',
    gender: (GENDER_OPTIONS.find((o) => o.value === employee?.gender) ?? GENDER_OPTIONS[0]).value,
    email: employee?.email || '',
    phone_number: employee?.phone_number || '',
    address: employee?.address || '',
    date_of_birth: getNormalizedDate(employee?.date_of_birth),
    national_id: employee?.national_id || '',
    passport_number: employee?.passport_number || '',
    tin: employee?.tin || '',
    residence_status: employee?.residence_status || RESIDENCE_STATUS_OPTIONS[0].value,
    department_id: idText(employee?.department_id),
    cost_center_id: idText(employee?.cost_center_id),
    manager_id: idText(employee?.manager_id),
    payable_ledger_id: idText(employee?.payable_ledger_id),
    create_payable: false,
    payable_ledger_name: '',
    employment_type:
      EMPLOYMENT_OPTIONS.find((o) => o.value === employee?.employment_type)?.value || '',
    join_date: getNormalizedDate(employee?.join_date),
    designation_id: idText(contract?.designation?.id),
    basic_salary: salary === null || salary === undefined ? '' : String(salary),
    contract_start_date: normalizedContractStartDate || null,
    contract_type: contract?.contract_type || CONTRACT_TYPE_OPTIONS[0].value,
    reason: '',
    user_id: idText(employee?.user_id),
  };
};

type Props = {
  employee?: Employee | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo humanResources/employees/EmployeeForm.tsx.
export default function EmployeeForm({ employee = null, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const {
    authOrganization,
    checkOrganizationPermission,
    hasOrganizationRole,
    organizationHasSubscribed,
  } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const employeesKey = useEmployeesKey();
  const isEditing = !!employee?.id;
  const [customName, setCustomName] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const showAccounting =
    organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE) &&
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_CREATE);
  const isAdministrator = hasOrganizationRole('Administrator');

  // ---- Queries ----
  const departmentsQuery = useAllDepartments();
  const designationsQuery = useAllDesignations();
  const employeesQuery = useAllEmployees();
  const ledgerOptions = useLedgerOptions(['Liabilities'], showAccounting);

  // New employee only — suggests the next number per the org's configured format,
  // pre-filling the field but never overriding anything HR already typed.
  const nextNumberQuery = useQuery({
    queryKey: [...employeesKey, 'nextNumber'],
    queryFn: () => employeesApi.nextNumber(),
    enabled: !isEditing,
    staleTime: 0,
  });

  const usersQuery = useQuery({
    queryKey: ['organizations', organizationId, 'users'],
    queryFn: () => costCentersApi.organizationUsers(organizationId!),
    enabled: isAdministrator && !!organizationId,
  });

  // ---- Form ----
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    formState: { dirtyFields },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: defaultValuesFor(employee),
  });

  const suggestedNumber = nextNumberQuery.data?.employee_number;
  useEffect(() => {
    if (!isEditing && suggestedNumber && !getValues('employee_number')) {
      setValue('employee_number', suggestedNumber);
    }
  }, [isEditing, suggestedNumber, getValues, setValue]);

  const showReasonField =
    isEditing &&
    !!(dirtyFields.cost_center_id || dirtyFields.department_id || dirtyFields.manager_id);

  // ---- Options ----
  const departmentOptions = useMemo(
    () =>
      (departmentsQuery.data ?? []).map((department) => ({
        value: String(department.id),
        label: department.name,
      })),
    [departmentsQuery.data]
  );
  const designationOptions = useMemo(
    () =>
      (designationsQuery.data ?? []).map((designation) => ({
        value: String(designation.id),
        label: designation.title || ' ',
      })),
    [designationsQuery.data]
  );
  // Web CostCenterSelector lists the signed-in user's cost centers; the employee's current
  // one (its defaultValue) shows even when it is not among them.
  const costCenterOptions = useMemo(() => {
    const options: SelectOption[] = (authOrganization?.costCenters ?? []).map(
      (costCenter: { id: number | string; name: string }) => ({
        value: String(costCenter.id),
        label: costCenter.name,
      })
    );
    const current = employee?.cost_center;
    if (current && !options.some((o) => o.value === String(current.id))) {
      options.unshift({ value: String(current.id), label: current.name });
    }
    return options;
  }, [authOrganization?.costCenters, employee?.cost_center]);
  const managerOptions = useMemo(() => {
    const options: SelectOption[] = (employeesQuery.data ?? [])
      .filter((option) => option.id !== employee?.id)
      .map((option) => ({
        value: String(option.id),
        label: employeeName(option),
        description: option.employee_number,
      }));
    const manager = employee?.manager;
    if (manager && !options.some((o) => o.value === String(manager.id))) {
      options.unshift({ value: String(manager.id), label: employeeName(manager) });
    }
    return options;
  }, [employeesQuery.data, employee?.id, employee?.manager]);
  const userOptions = useMemo(
    () =>
      (usersQuery.data ?? []).map((user) => ({
        value: String(user.id),
        label: user.name,
        description: user.email,
      })),
    [usersQuery.data]
  );

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (payload: EmployeePayload) =>
      isEditing
        ? employeesApi.update({ ...payload, id: employee!.id })
        : employeesApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeesKey });
      onSaved(isEditing ? f.messages.updated : f.messages.added);
      onDismiss();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong));
    },
  });

  const onSubmit = (values: FormValues) => {
    const salary = values.basic_salary as unknown as number | string | null;
    mutation.mutate({
      ...values,
      id: employee?.id,
      department_id: toId(values.department_id),
      cost_center_id: toId(values.cost_center_id),
      manager_id: toId(values.manager_id),
      payable_ledger_id: toId(values.payable_ledger_id),
      designation_id: toId(values.designation_id),
      user_id: toId(values.user_id),
      basic_salary: salary === '' || salary === null ? null : Number(salary),
      // WEB-QUIRK kept: create_payable is never switched on by the web form.
      create_payable: values.create_payable,
      date_of_birth: formatDateToAPI(values.date_of_birth),
      join_date: formatDateToAPI(values.join_date),
      contract_start_date: formatDateToAPI(values.contract_start_date),
      reason: values.reason || null,
    });
  };

  const section = (title: string) => (
    <Text style={[styles.section, { color: palette.textPrimary }]}>{title}</Text>
  );

  return (
    <FormDialog
      title={
        isEditing
          ? f.titleEdit
              .replace('{firstName}', employee!.first_name)
              .replace('{lastName}', employee!.last_name)
          : f.titleAdd
      }
      cancelLabel={f.buttons.cancel}
      submitLabel={isEditing ? f.buttons.update : f.buttons.create}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => void handleSubmit(onSubmit)()}
    >
      {/* Personal Information */}
      {section(f.sections.personal)}
      <TextField control={control} name="first_name" label={f.labels.firstName} />
      <TextField control={control} name="middle_name" label={f.labels.middleName} />
      <TextField control={control} name="last_name" label={f.labels.lastName} />
      <TextField
        control={control}
        name="employee_number"
        label={f.labels.employeeNumber}
        helper={!isEditing && suggestedNumber ? f.helpers.suggestedNumber : undefined}
      />
      <SelectField
        control={control}
        name="gender"
        label={f.labels.gender}
        options={GENDER_OPTIONS}
      />
      <DateField control={control} name="date_of_birth" label={f.labels.dateOfBirth} />

      {/* Contact Information */}
      {section(f.sections.contact)}
      <TextField
        control={control}
        name="email"
        label={f.labels.email}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <TextField
        control={control}
        name="phone_number"
        label={f.labels.phoneNumber}
        keyboardType="phone-pad"
      />
      <TextField control={control} name="address" label={f.labels.address} />

      {/* Identification */}
      {section(f.sections.identification)}
      <TextField control={control} name="national_id" label={f.labels.nationalId} />
      <TextField control={control} name="passport_number" label={f.labels.passportNumber} />
      <TextField control={control} name="tin" label={f.labels.tin} />
      <SelectField
        control={control}
        name="residence_status"
        label={f.labels.residenceStatus}
        options={RESIDENCE_STATUS_OPTIONS}
      />

      {/* Employment Details */}
      {section(f.sections.employment)}
      <EmployeeSelectField
        control={control}
        name="department_id"
        label={f.labels.department}
        options={departmentOptions}
        loading={departmentsQuery.isFetching && !departmentsQuery.data}
      />
      <EmployeeSelectField
        control={control}
        name="employment_type"
        label={f.labels.employmentType}
        options={EMPLOYMENT_OPTIONS}
      />
      <DateField control={control} name="join_date" label={f.labels.joinDate} />
      <EmployeeSelectField
        control={control}
        name="cost_center_id"
        label={f.labels.costCenter}
        options={costCenterOptions}
      />
      <EmployeeSelectField
        control={control}
        name="manager_id"
        label={f.labels.lineManager}
        options={managerOptions}
        loading={employeesQuery.isLoading}
      />
      {showReasonField ? (
        <TextField
          control={control}
          name="reason"
          label={f.labels.reasonForChange}
          placeholder={f.placeholders.reasonForChange}
          helper={f.helpers.reasonForChange}
          multiline
          numberOfLines={2}
        />
      ) : null}

      {/* Payroll & Contract Settings */}
      {section(f.sections.payrollContract)}
      <EmployeeSelectField
        control={control}
        name="designation_id"
        label={f.labels.designation}
        options={designationOptions}
        loading={designationsQuery.isFetching && !designationsQuery.data}
      />
      <AmountField control={control} name="basic_salary" label={f.labels.basicSalary} />
      <DateField control={control} name="contract_start_date" label={f.labels.contractStartDate} />
      <SelectField
        control={control}
        name="contract_type"
        label={f.labels.contractType}
        options={CONTRACT_TYPE_OPTIONS}
      />

      {/* Accounting Settings — no ledger to pick from without Accounts & Finance */}
      {showAccounting ? (
        <>
          {section(f.sections.accounting)}
          <View style={styles.switchRow}>
            <Switch
              value={customName}
              disabled={isEditing}
              accessibilityLabel={f.labels.customAccountName}
              onValueChange={() => {
                setCustomName((prev) => !prev);
                setValue('payable_ledger_id', '');
                setValue('payable_ledger_name', '');
              }}
            />
            <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>
              {f.labels.customAccountName}
            </Text>
          </View>
          {!customName ? (
            <EmployeeSelectField
              control={control}
              name="payable_ledger_id"
              label={f.labels.payableAccount}
              options={ledgerOptions}
            />
          ) : !isEditing ? (
            <TextField
              control={control}
              name="payable_ledger_name"
              label={f.labels.payableLedgerName}
              placeholder={f.placeholders.payableLedgerName}
            />
          ) : null}
        </>
      ) : null}

      {/* Linked user account */}
      {isAdministrator ? (
        <>
          {section(f.sections.linkedUser)}
          <EmployeeSelectField
            control={control}
            name="user_id"
            label={f.labels.linkedUser}
            options={userOptions}
            loading={usersQuery.isLoading}
          />
        </>
      ) : null}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.semiBold, fontSize: 15, marginTop: 12, marginBottom: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  switchLabel: { flex: 1 },
});
