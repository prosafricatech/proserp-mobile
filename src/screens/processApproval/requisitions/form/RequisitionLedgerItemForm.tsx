import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import type { MeasurementUnit } from '../../../../api/modules/masters/types';
import {
  requisitionsApi,
  type RelatableTransaction,
  type RequisitionItem,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import BillPicker, { type BillOption } from '../../../../components/form/pickers/BillPicker';
import SelectField from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { MODULES } from '../../../../constants/modules';
import { dictionary, format } from '../../../../i18n';
import { readableDate } from '../../../dashboard/format';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount, toNumber } from './itemMath';

const t = dictionary.processApproval.form;

type Values = {
  ledger_id: string;
  measurement_unit_id: string;
  quantity: string;
  rate: string;
  relatable_type: string;
  relatable_id: string;
  remarks: string;
};

const ledgerItemSchema = (units: MeasurementUnit[]) => {
  const unitAllowsFraction = (unitId: string) =>
    units.find((unit) => String(unit.id) === unitId)?.allows_fractional !== false;

  return yup.object({
    ledger_id: yup.string().required(t.ledgerItem.validation.expenseName),
    measurement_unit_id: yup.string().required(t.ledgerItem.validation.measurementUnit),
    quantity: yup
      .string()
      .required(t.ledgerItem.validation.quantity)
      .test('quantity', function (value) {
        const quantity = toNumber(value);
        if (quantity <= 0) {
          return this.createError({ message: t.ledgerItem.validation.quantityPositive });
        }
        if (!unitAllowsFraction(this.parent.measurement_unit_id) && !Number.isInteger(quantity)) {
          return this.createError({ message: t.ledgerItem.validation.wholeUnit });
        }
        return true;
      }),
    rate: yup
      .string()
      .required(t.ledgerItem.validation.rate)
      .test('rate', t.ledgerItem.validation.ratePositive, (value) => toNumber(value) > 0),
    relatable_type: yup.string().default(''),
    relatable_id: yup.string().default(''),
    remarks: yup.string().default(''),
  });
};

type Props = {
  ledgers: LedgerOption[];
  units: MeasurementUnit[];
  currencyId?: number;
  item?: RequisitionItem | null;
  onSave: (item: RequisitionItem) => void;
  onClose?: () => void;
};

// A linked bill is numbered by invoiceNo. Without a currency code the amount is shown as a plain
// number, like the web row (a bill carries no currency).
export const relatableLabel = (related: RelatableTransaction) =>
  `${related.relatableNo || related.certificateNo || related.invoiceNo || ''} (${readableDate(
    related.order_date || related.certificate_date || related.transaction_date,
    false
  )} - ${(related.unapproved_amount ?? 0).toLocaleString(
    'en-US',
    related.currency?.code
      ? { style: 'currency', currency: related.currency.code }
      : { minimumFractionDigits: 2 }
  )})`;

// Port of live-repo RequisitionLedgerItemForm.tsx (PAYMENT and IMPREST lines).
export default function RequisitionLedgerItemForm({
  ledgers,
  units,
  currencyId,
  item,
  onSave,
  onClose,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, organizationHasSubscribed } = useAuth();
  const deferGrnBilling = !!authOrganization?.organization.settings?.defer_grn_billing;

  // Web: "purchase" unless the org bills GRNs separately, then "bill" instead; certificates
  // need Project Management.
  const relatableTypes = [
    ...(!deferGrnBilling
      ? [{ value: 'purchase', label: t.ledgerItem.relatableTypes.purchase }]
      : []),
    ...(organizationHasSubscribed(MODULES.PROJECT_MANAGEMENT)
      ? [
          {
            value: 'subcontract_certificate',
            label: t.ledgerItem.relatableTypes.subcontractCertificate,
          },
        ]
      : []),
    ...(deferGrnBilling ? [{ value: 'bill', label: t.ledgerItem.relatableTypes.bill }] : []),
  ];

  const schema = ledgerItemSchema(units);

  const { control, handleSubmit, setValue, setError, reset, formState } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      ledger_id: item?.ledger_id ? String(item.ledger_id) : '',
      measurement_unit_id: String(item?.measurement_unit_id ?? item?.measurement_unit?.id ?? ''),
      quantity: item?.quantity != null ? String(item.quantity) : '',
      rate: item?.rate != null ? String(item.rate) : '',
      relatable_type: item?.relatable_type ?? '',
      relatable_id: item?.relatable_id ? String(item.relatable_id) : '',
      remarks: item?.remarks ?? '',
    },
  });

  const [ledgerId, relatableType, relatableId, quantity, rate] = useWatch({
    control,
    name: ['ledger_id', 'relatable_type', 'relatable_id', 'quantity', 'rate'],
  });
  const amount = toNumber(quantity) * toNumber(rate);
  const selectedLedger = ledgers.find((ledger) => String(ledger.id) === ledgerId);

  // Bills are picked through the Bill picker (Supplier -> Bill), not from the ledger's related
  // transactions. An edited bill line starts on its bill.
  const [selectedBill, setSelectedBill] = React.useState<BillOption | null>(
    item?.relatable_type === 'bill' && item.relatable
      ? (item.relatable as unknown as BillOption)
      : null
  );
  const isBill = relatableType === 'bill';

  const relatedQuery = useQuery({
    queryKey: [
      'processApproval',
      authOrganization?.organization.id,
      'relatedTransactions',
      { ledgerId, relatableType, currencyId },
    ],
    queryFn: () =>
      requisitionsApi.relatedTransactions({
        ledger_id: Number(ledgerId),
        type: relatableType,
        currency_id: currencyId,
        payment_status: 'partially_and_not_approved',
      }),
    enabled: !!ledgerId && !!relatableType && !isBill,
  });
  const related = relatedQuery.data ?? [];
  const selectedRelated: RelatableTransaction | null = isBill
    ? (selectedBill as unknown as RelatableTransaction | null)
    : (related.find((transaction) => String(transaction.id) === relatableId) ??
      (item?.relatable && String(item.relatable.id) === relatableId ? item.relatable : null));

  const amountMessage = (transaction: RelatableTransaction) => {
    const max = Number(transaction.unapproved_amount ?? 0).toLocaleString();
    return transaction.capped_by_purchase_order
      ? format(t.ledgerItem.amountExceedsUnapprovedCapped, {
          amount: max,
          orderNo: String(transaction.purchase_order_no),
        })
      : format(t.ledgerItem.amountExceedsUnapproved, { amount: max });
  };
  const amountError =
    selectedRelated && amount > Number(selectedRelated.unapproved_amount ?? 0)
      ? amountMessage(selectedRelated)
      : undefined;

  const save = (values: Values) => {
    const lineAmount = toNumber(values.quantity) * toNumber(values.rate);
    if (selectedRelated && lineAmount > Number(selectedRelated.unapproved_amount ?? 0)) {
      setError('quantity', { type: 'manual', message: amountMessage(selectedRelated) });
      return;
    }
    const ledger = ledgers.find((option) => String(option.id) === values.ledger_id);
    const unit = units.find((option) => String(option.id) === values.measurement_unit_id);
    onSave({
      ...item,
      ledger_id: Number(values.ledger_id),
      ledger: ledger ? { id: ledger.id, name: ledger.name } : item?.ledger,
      measurement_unit_id: Number(values.measurement_unit_id),
      unit_symbol: unit?.symbol,
      measurement_unit: unit ? { id: Number(unit.id), symbol: unit.symbol } : undefined,
      quantity: toNumber(values.quantity),
      rate: toNumber(values.rate),
      amount: lineAmount,
      relatable_type: values.relatable_type || null,
      relatable_id: selectedRelated ? selectedRelated.id : null,
      relatable: selectedRelated,
      relatableNo: selectedRelated?.relatableNo || selectedRelated?.certificateNo,
      remarks: values.remarks,
    });
    if (!item) {
      setSelectedBill(null);
      reset({
        ledger_id: '',
        measurement_unit_id: '',
        quantity: '',
        rate: '',
        relatable_type: '',
        relatable_id: '',
        remarks: '',
      });
    }
  };

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <SelectField
        control={control}
        name="ledger_id"
        label={t.ledgerItem.ledgerName}
        icon="book-outline"
        options={ledgers.map((ledger) => ({ value: String(ledger.id), label: ledger.name }))}
        onSelect={() => {
          setValue('relatable_id', '');
          setSelectedBill(null);
        }}
      />
      <SelectField
        control={control}
        name="measurement_unit_id"
        label={t.common.unit}
        icon="scale-balance"
        options={units.map((unit) => ({
          value: String(unit.id),
          label: `${unit.name} (${unit.symbol})`,
        }))}
      />
      <TextField
        control={control}
        name="quantity"
        label={t.common.quantity}
        icon="counter"
        keyboardType="decimal-pad"
      />
      <TextField
        control={control}
        name="rate"
        label={t.common.rate}
        icon="cash"
        keyboardType="decimal-pad"
      />

      <View style={styles.amountRow}>
        <Text style={{ color: palette.textSecondary }}>{t.common.amount}</Text>
        <Text style={[styles.amount, { color: palette.textPrimary }]}>{formatAmount(amount)}</Text>
      </View>
      {amountError && !formState.errors.quantity ? (
        <HelperText type="error" visible>
          {amountError}
        </HelperText>
      ) : null}

      {relatableTypes.length ? (
        <SelectField
          control={control}
          name="relatable_type"
          label={t.ledgerItem.linkedTo}
          icon="link-variant"
          options={relatableTypes}
          onSelect={() => {
            setValue('relatable_id', '');
            setSelectedBill(null);
          }}
        />
      ) : null}
      {isBill ? (
        <BillPicker
          label={t.ledgerItem.relatableTo}
          value={selectedBill}
          stakeholder={selectedLedger?.stakeholders?.[0] ?? null}
          currencyId={currencyId ?? null}
          onChange={(bill) => {
            setSelectedBill(bill);
            setValue('relatable_id', bill ? String(bill.id) : '');
          }}
        />
      ) : relatableType ? (
        relatedQuery.isFetching ? (
          <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
        ) : (
          <SelectField
            control={control}
            name="relatable_id"
            label={t.ledgerItem.relatableTo}
            icon="file-link-outline"
            options={related.map((transaction) => ({
              value: String(transaction.id),
              label: relatableLabel(transaction),
            }))}
          />
        )
      ) : null}

      <TextField control={control} name="remarks" label={t.common.remarks} icon="text" />

      <View style={styles.actions}>
        {onClose ? <Button onPress={onClose}>{t.ledgerItem.closeEdit}</Button> : null}
        <Button
          mode="contained"
          icon={item ? 'check' : 'plus'}
          onPress={() => void handleSubmit(save)()}
        >
          {item ? t.common.done : t.common.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  amount: { fontFamily: fonts.semiBold, fontSize: 16 },
  progress: { marginVertical: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
});
