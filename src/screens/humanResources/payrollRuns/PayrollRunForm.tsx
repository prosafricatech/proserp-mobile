import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../api/client';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { payrollRunsApi } from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { costCentersApi } from '../../../api/modules/masters/costCenters/services';
import FormDialog from '../../../components/common/FormDialog';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { payrollPeriodsKey, payrollRunKeys, useOrganizationId } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.form;
const monthNames = dictionary.hr.payrollRuns.months;

type Props = {
  onClose: () => void;
  payrollPeriod: PayrollPeriod | null;
  payrollRun?: PayrollRun | null;
  onSuccess?: () => void;
  runs?: PayrollRun[];
  // Mobile: the form unmounts as it closes, so the parent shows the success snackbar
  // (web enqueueSnackbar).
  onNotice?: (message: string) => void;
};

type FormData = {
  payroll_period_id: number;
  cost_center_id: number | null;
};

// Port of live-repo humanResources/payrollRuns/PayrollRunForm.tsx.
export default function PayrollRunForm({
  onClose,
  payrollPeriod,
  payrollRun = null,
  onSuccess,
  runs = [],
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');

  // Existing branch (cost center) / company-wide runs decide whether a cost center is required.
  const hasBranchRun = runs.some((run) => run.cost_center_id !== null);
  const hasCompanyWideRun = runs.some((run) => run.cost_center_id === null);
  const isCostCenterRequired = hasBranchRun || (!hasCompanyWideRun && runs.length > 0);
  const isEditMode = !!payrollRun?.id;

  const validationSchema = useMemo(
    () =>
      yup.object({
        payroll_period_id: yup.number().required(t.errors.periodRequired),
        cost_center_id: yup
          .number()
          .nullable()
          .when([], {
            is: () => isCostCenterRequired,
            then: (schema) => schema.required(t.errors.costCenterRequired),
            otherwise: (schema) => schema.optional(),
          }),
      }),
    [isCostCenterRequired]
  );

  // The edit values are known up front, so they seed the form (web reset() in an effect).
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(validationSchema) as never,
    defaultValues: {
      payroll_period_id: payrollRun
        ? payrollRun.payroll_period_id || payrollPeriod?.id || 0
        : payrollPeriod?.id || 0,
      cost_center_id: payrollRun?.cost_center_id || null,
    },
  });

  // ---- Cost centers (web CostCenterSelector) ----
  const costCentersQuery = useQuery({
    queryKey: ['master-options', orgId, 'cost-centers', 'records'],
    queryFn: () => costCentersApi.listAll(),
  });
  const costCenterOptions = useMemo(() => {
    const options = (costCentersQuery.data ?? []).map((costCenter) => ({
      value: String(costCenter.id),
      label: costCenter.name,
    }));
    // Mobile: MUI Autocomplete's clear (x) becomes an explicit "Company-wide run" choice.
    return isCostCenterRequired
      ? options
      : [{ value: '', label: dictionary.hr.payrollRuns.listItem.companyWideRun }, ...options];
  }, [costCentersQuery.data, isCostCenterRequired]);

  // ---- Create ----
  const { mutate: addPayrollRun, isPending: isAdding } = useMutation({
    mutationFn: payrollRunsApi.create,
    onSuccess: () => {
      onClose();
      onNotice?.(t.messages.created);
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
      queryClient.invalidateQueries({
        queryKey: payrollRunKeys.forPeriod(orgId, payrollPeriod?.id),
      });
      queryClient.invalidateQueries({ queryKey: payrollPeriodsKey(orgId) });
      if (onSuccess) onSuccess();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  // WEB-QUIRK kept: web always calls addPayrollRun, even in edit mode (there is no update call).
  const onSubmit = (data: FormData) =>
    addPayrollRun({
      payroll_period_id: payrollPeriod?.id || data.payroll_period_id,
      cost_center_id: data.cost_center_id,
    });

  const monthName = payrollPeriod ? monthNames[payrollPeriod.month - 1] || '' : '';
  const getInfoMessage = () => {
    if (payrollRun?.id) return t.info.edit;
    if (hasBranchRun) return t.info.hasBranchRun;
    if (hasCompanyWideRun) return t.info.hasCompanyWideRun;
    return t.info.createNew.replace('{period}', `${monthName} ${payrollPeriod?.year || ''}`);
  };

  const alertColor = isCostCenterRequired ? palette.warning : palette.info;

  return (
    <FormDialog
      title={isEditMode ? t.title.edit : t.title.create}
      cancelLabel={t.buttons.cancel}
      submitLabel={isEditMode ? t.buttons.update : t.buttons.create}
      submitting={isAdding}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit(onSubmit)()}
    >
      <View style={[styles.alert, { borderColor: alertColor }]}>
        <Text style={{ color: palette.textPrimary }}>{getInfoMessage()}</Text>
      </View>

      <Controller
        control={control}
        name="cost_center_id"
        render={({ field }) => (
          <SelectInput
            label={isCostCenterRequired ? t.labels.costCenterRequired : t.labels.costCenterOptional}
            options={costCenterOptions}
            value={field.value ? String(field.value) : ''}
            error={errors.cost_center_id?.message}
            onChange={(option) => field.onChange(option.value ? Number(option.value) : null)}
          />
        )}
      />
      {errors.cost_center_id ? (
        <HelperText type="error">{errors.cost_center_id.message}</HelperText>
      ) : null}
      {!isCostCenterRequired && !isEditMode ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {t.labels.leaveEmpty}
        </Text>
      ) : null}

      {isEditMode ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>
            {t.labels.currentStatus}{' '}
            <Text style={styles.bold}>{payrollRun?.status || t.labels.draft}</Text>
          </Text>
        </View>
      ) : null}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  bold: { fontFamily: fonts.bold },
});
