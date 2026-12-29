// Port of live-repo assets/disposal/AssetDisposalDialogContent.tsx: dispose of an asset (sold,
// scrapped or written off) on a date, with the proceeds and the ledger they go to when it is
// sold, the cost center and remarks. The net book value and the gain or loss (proceeds − net book
// value when sold, − net book value otherwise) show as web shows them, the latter updating while
// the proceeds are typed. Web's Dialog goes full screen below lg (every phone).

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  assetRegisterApi,
  type AssetDisposalPayload,
  type DisposalMethod,
} from '../../../../api/modules/assets/register/services';
import type { AssetDetail } from '../../../../api/modules/assets/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import AmountField from '../../../../components/form/AmountField';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { toNumber } from '../../../../lib/numbers';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { twoDecimals } from '../../../dashboard/format';
import { invalidateAssetRegister, netBookValue } from '../shared/assetRegisterShared';
import { AssetCostCenterPicker } from '../shared/AssetPickers';

const t = dictionary.assets.register.disposal.form;
const v = t.errors.validation;

const METHODS: DisposalMethod[] = ['sold', 'scrapped', 'written_off'];

const METHOD_OPTIONS: SelectOption[] = METHODS.map((method) => ({
  value: method,
  label: t.methods[method],
}));

// Web LedgerSelect allowedGroups for the proceeds.
const PROCEEDS_LEDGER_GROUPS = [
  'Cash and cash equivalents',
  'Accounts Receivable',
  'Current Assets',
  'Current Liabilities',
];

type DisposalFormValues = {
  disposal_date: string | null;
  disposal_method: DisposalMethod;
  proceeds: string;
  proceeds_ledger_id: number | null;
  cost_center_id: number | null;
  remarks: string;
};

const FORM_FIELDS = new Set<string>([
  'disposal_date',
  'disposal_method',
  'proceeds',
  'proceeds_ledger_id',
  'cost_center_id',
  'remarks',
]);

// Web's validationSchema (its `.when`s use the object form, so they run). Web's comma field turns
// a cleared amount into NaN and yup's English type error; here a cleared amount is "required".
const schema = yup.object({
  disposal_date: yup.string().nullable().required(v.disposalDate.required),
  disposal_method: yup.string().required(v.disposalMethod.required),
  proceeds: yup
    .number()
    .transform((value, original) => (original === '' ? null : value))
    .nullable()
    .when('disposal_method', {
      is: 'sold',
      then: (rule) => rule.required(v.proceeds.required).min(0, v.proceeds.required),
    }),
  proceeds_ledger_id: yup
    .number()
    .nullable()
    .when('disposal_method', {
      is: 'sold',
      then: (rule) => rule.required(v.proceedsLedger.required).positive(v.proceedsLedger.required),
    }),
  cost_center_id: yup.number().nullable(),
  remarks: yup.string().nullable(),
});

// DateTimeInput keeps ISO strings; the form keeps web's YYYY-MM-DD.
const toIso = (day: string | null) => (day ? dayjs(day).toISOString() : null);
const toDay = (iso: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DD') : null);

type Props = {
  asset: AssetDetail;
  onClose: () => void;
  /** The success message; the opener shows it once the dialog has closed. */
  onSaved: (message: string) => void;
};

export default function AssetDisposalForm({ asset, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');

  const nbv = netBookValue(asset);

  const { control, handleSubmit, setError } = useForm<DisposalFormValues>({
    resolver: yupResolver(schema) as never,
    // Web's defaultValues. Deviation: web shows the proceeds' 0 as a blank field; here the 0
    // shows, so a field cleared by hand can still be told apart and reported as required.
    defaultValues: {
      disposal_date: dayjs().format('YYYY-MM-DD'),
      disposal_method: 'sold',
      proceeds: '0',
      proceeds_ledger_id: null,
      cost_center_id: asset.cost_center_id ?? null,
      remarks: '',
    },
  });

  const method = useWatch({ control, name: 'disposal_method' });
  const proceedsText = useWatch({ control, name: 'proceeds' });
  // Web: (proceeds || 0) − net book value when sold, − net book value otherwise.
  const proceeds = toNumber(proceedsText);
  const gainLoss = method === 'sold' ? proceeds - nbv : -nbv;

  // ---------- Dispose (web disposeAsset) ----------
  const disposeAsset = useMutation({
    mutationFn: (payload: AssetDisposalPayload) => assetRegisterApi.dispose(asset.id, payload),
    onSuccess: () => {
      invalidateAssetRegister(queryClient, organizationId);
      // Web shows its own text here, not the server's message.
      onSaved(t.messages.success);
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field)) {
          setError(field as keyof DisposalFormValues, { type: 'server', message });
        }
      });
      setNotice(getErrorMessage(error, dictionary.masters.common.failed));
    },
  });

  // Web sends every form value, cast by its schema (a cleared proceeds amount goes as null).
  const submit = handleSubmit((values) =>
    disposeAsset.mutate({
      disposal_date: values.disposal_date ?? '',
      disposal_method: values.disposal_method,
      proceeds: values.proceeds === '' ? null : Number(values.proceeds),
      proceeds_ledger_id: values.proceeds_ledger_id,
      cost_center_id: values.cost_center_id,
      remarks: values.remarks,
    })
  );

  const saving = disposeAsset.isPending;

  return (
    <FullScreenDialog
      title={`${t.title} — ${asset.code}`}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!saving}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={saving}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.error}
            textColor={palette.primaryContrast}
            loading={saving}
            disabled={saving}
            onPress={() => void submit()}
          >
            {t.buttons.save}
          </Button>
        </>
      }
    >
      <InlineAlert severity="info">{`${t.labels.netBookValue}: ${twoDecimals(nbv)}`}</InlineAlert>

      <View>
        <Controller
          control={control}
          name="disposal_date"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View style={styles.dateField}>
              <DateTimeInput
                label={t.labels.disposalDate}
                withTime={false}
                value={toIso(value)}
                error={error?.message}
                onChange={(next) => onChange(toDay(next))}
              />
            </View>
          )}
        />
        <Controller
          control={control}
          name="disposal_method"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <SelectInput
              label={t.labels.disposalMethod}
              options={METHOD_OPTIONS}
              value={value}
              error={error?.message}
              onChange={(option) => onChange(option.value)}
            />
          )}
        />

        {method === 'sold' ? (
          <>
            <AmountField control={control} name="proceeds" label={t.labels.proceeds} />
            <Controller
              control={control}
              name="proceeds_ledger_id"
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <LedgerSelect
                  label={t.labels.proceedsLedger}
                  allowedGroups={PROCEEDS_LEDGER_GROUPS}
                  value={value}
                  error={error?.message}
                  onChange={(ledger) => onChange(ledger?.id ?? null)}
                />
              )}
            />
          </>
        ) : null}

        <Controller
          control={control}
          name="cost_center_id"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <AssetCostCenterPicker
              label={t.labels.costCenter}
              value={value}
              onChange={onChange}
              saved={asset.cost_center}
              error={error?.message}
            />
          )}
        />
        <TextField
          control={control}
          name="remarks"
          label={t.labels.remarks}
          multiline
          numberOfLines={2}
        />
      </View>

      <Text
        variant="titleSmall"
        accessibilityLiveRegion="polite"
        style={[styles.gainLoss, { color: gainLoss >= 0 ? palette.success : palette.error }]}
      >
        {`${t.labels.gainLoss}: ${twoDecimals(gainLoss)}`}
      </Text>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  // DateTimeInput leaves no room under itself unless it shows an error.
  dateField: { marginBottom: 12 },
  gainLoss: { fontFamily: fonts.semiBold },
});
