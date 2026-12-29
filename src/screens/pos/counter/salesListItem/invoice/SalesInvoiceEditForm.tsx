import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Controller, useForm, useWatch, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import {
  posSaleInvoicesApi,
  type InvoiceDetails,
} from '../../../../../api/modules/pos/sales/invoices/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { InvoiceDialogLayout } from './InvoiceDialogShell';
import {
  currencyAmount,
  useInvalidateSaleDocuments,
  useInvoiceKeys,
  useTermsAndInstructions,
} from './invoiceQueries';
import { SummaryCard } from './invoiceParts';
import SaleInvoiceItems from './SaleInvoiceItems';
import TermsAndInstructionsField from './TermsAndInstructionsField';

const t = dictionary.pos.forms.counter.invoice;
const x = dictionary.posExtra.invoices;

// Web validates only the invoice date.
const schema = yup.object({
  transaction_date: yup
    .string()
    .required(t.validation.invoiceDateRequired)
    .typeError(t.validation.invoiceDateRequired),
  internal_reference: yup.string().nullable(),
  customer_reference: yup.string().nullable(),
  narration: yup.string().nullable(),
  terms_and_instructions: yup.string().nullable(),
  due_date: yup.string().default(''),
});

type Values = yup.InferType<typeof schema>;

const SERVER_FIELDS: Path<Values>[] = [
  'transaction_date',
  'internal_reference',
  'customer_reference',
  'narration',
  'terms_and_instructions',
  'due_date',
];

type Props = {
  // GET /accounts/customer-invoices/{id}, fetched when the dialog opened.
  invoice: InvoiceDetails;
  // The sale whose Invoices tab lists the invoice.
  saleId?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/invoice/SalesInvoiceEditForm.tsx. Rendered inside
// the edit dialog's frame.
export default function SalesInvoiceEditForm({ invoice, saleId, onClose, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const keys = useInvoiceKeys();
  const invalidate = useInvalidateSaleDocuments();
  const [notice, setNotice] = useState('');

  const items = invoice.items ?? [];
  const currencyCode = invoice.currency?.code;
  const vatRegistered = !!organization?.settings?.vat_registered;

  const { control, handleSubmit, setError } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      internal_reference: invoice.internal_reference,
      customer_reference: invoice.customer_reference,
      narration: invoice.narration,
      terms_and_instructions: invoice.terms_and_instructions,
      transaction_date: dayjs(invoice.transaction_date).toISOString(),
      // WEB-QUIRK: an invoice without a due date is saved with "now" unless it is changed.
      due_date: (invoice.due_date !== null ? dayjs(invoice.due_date) : dayjs()).toISOString(),
    },
  });
  const transactionDate = useWatch({ control, name: 'transaction_date' });

  // ---------- queries ----------
  const termsQuery = useTermsAndInstructions();

  // ---------- mutation ----------
  const updateInvoice = useMutation({
    mutationFn: (values: Values) => posSaleInvoicesApi.update({ ...values, id: invoice.id }),
    onSuccess: (data) => {
      invalidate({ saleId, invoices: true, extra: [keys.invoice(invoice.id)] });
      onSaved(data?.message ?? '');
      onClose();
    },
    onError: (error) => {
      if (!applyServerErrors(error, setError, SERVER_FIELDS)) {
        setNotice(getErrorMessage(error, x.common.somethingWentWrong));
      }
    },
  });

  // ---------- amounts ----------
  // Web: the "VAT Amount" is the saved VAT of the lines whose product is not exempted.
  const { totalAmount, vatableAmount } = items.reduce(
    (acc, item) => {
      acc.totalAmount += Number(item.rate) * Number(item.quantity);
      if (item.product?.vat_exempted !== 1) {
        acc.vatableAmount += Number(item.vat_amount || 0);
      }
      return acc;
    },
    { totalAmount: 0, vatableAmount: 0 }
  );

  return (
    <InvoiceDialogLayout
      title={format(t.editTitle, { invoiceNo: invoice.invoiceNo })}
      onDismiss={onClose}
      // Web shows a skeleton instead of the whole form until the saved terms are loaded.
      loading={termsQuery.isLoading}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose}>{t.buttons.cancel}</Button>
          <Button
            mode="contained"
            loading={updateInvoice.isPending}
            disabled={updateInvoice.isPending}
            onPress={() => void handleSubmit((values) => updateInvoice.mutate(values))()}
          >
            {t.buttons.save}
          </Button>
        </>
      }
    >
      <View style={styles.fields}>
        {/* Invoice Date */}
        <Controller
          control={control}
          name="transaction_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={t.labels.invoiceDate}
              value={field.value || null}
              minDate={organization?.recording_start_date}
              onChange={(value) => field.onChange(value ?? '')}
              error={fieldState.error?.message}
            />
          )}
        />

        {/* Internal Reference */}
        <TextField control={control} name="internal_reference" label={t.labels.internalReference} />

        {/* Customer Reference */}
        <TextField control={control} name="customer_reference" label={t.labels.customerReference} />

        {/* Due Date */}
        <Controller
          control={control}
          name="due_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={t.labels.dueDate}
              value={field.value || null}
              minDate={transactionDate}
              onChange={(value) => field.onChange(value ?? '')}
              error={fieldState.error?.message}
            />
          )}
        />

        {/* Terms and Instructions */}
        <TermsAndInstructionsField
          control={control}
          name="terms_and_instructions"
          label={t.labels.termsAndInstructions}
          suggestions={termsQuery.data ?? []}
        />

        {/* Narration */}
        <TextField
          control={control}
          name="narration"
          label={t.labels.narration}
          multiline
          numberOfLines={2}
        />

        {/* Summary */}
        <SummaryCard
          title={t.labels.summary}
          lines={[
            {
              key: 'total',
              label: t.labels.total,
              value: currencyAmount(totalAmount, currencyCode),
            },
            ...(vatRegistered
              ? [
                  {
                    key: 'vat',
                    label: t.labels.vatAmount,
                    value: currencyAmount(vatableAmount, currencyCode),
                  },
                  {
                    key: 'grandTotal',
                    label: t.labels.grandTotal,
                    value: currencyAmount(totalAmount + vatableAmount, currencyCode),
                  },
                ]
              : []),
          ]}
        />
      </View>

      <SaleInvoiceItems isRetrieving={false} saleItems={items} currencyCode={currencyCode} />
    </InvoiceDialogLayout>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 4 },
});
