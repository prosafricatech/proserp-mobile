import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { useForm, type Path } from 'react-hook-form';
import { Button } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import { posSaleInvoicesApi } from '../../../../../api/modules/pos/sales/invoices/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import { dictionary } from '../../../../../i18n';
import { InvoiceDialogLayout } from './InvoiceDialogShell';
import { useInvalidateSaleDocuments } from './invoiceQueries';
import SaleInvoiceItems, { type InvoiceLine } from './SaleInvoiceItems';
import SaleInvoiceTopInformation from './SaleInvoiceTopInformation';

const t = dictionary.pos.forms.counter.invoice;
const x = dictionary.posExtra.invoices;

// Web validates only the invoice date; every other value is sent as entered.
const schema = yup.object({
  transaction_date: yup
    .string()
    .required(t.validation.invoiceDateRequired)
    .typeError(t.validation.invoiceDateRequired),
  internal_reference: yup.string().default(''),
  customer_reference: yup.string().default(''),
  delivery_note_ids: yup.array(yup.number().required()).default([]),
  narration: yup.string().default(''),
  is_tax_invoice: yup.boolean().default(false),
  due_date: yup.string().default(''),
  terms_and_instructions: yup.string().default(''),
});

export type SaleInvoiceFormValues = yup.InferType<typeof schema>;

const SERVER_FIELDS: Path<SaleInvoiceFormValues>[] = [
  'transaction_date',
  'internal_reference',
  'customer_reference',
  'delivery_note_ids',
  'narration',
  'due_date',
  'terms_and_instructions',
];

type Props = {
  // The sale as GET /pos/sale/{id} returned it when the dialog opened.
  sale: SalesOrder;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/invoice/SaleInvoiceForm.tsx (the "New Invoice"
// dialog content). Rendered inside the create dialog's frame.
export default function SaleInvoiceForm({ sale, onClose, onSaved }: Props) {
  const invalidate = useInvalidateSaleDocuments();
  const [notice, setNotice] = useState('');
  const [isRetrieving, setIsRetrieving] = useState(false);
  // Instant sales invoice their own items; other sales the items of the chosen delivery notes.
  const [saleItems, setSaleItems] = useState<InvoiceLine[]>(() =>
    !sale.is_instant_sale ? [] : sale.sale_items || []
  );

  const { control, handleSubmit, setError } = useForm<SaleInvoiceFormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      internal_reference: sale.saleNo || '',
      customer_reference: '',
      delivery_note_ids: [],
      narration: '',
      is_tax_invoice: false,
      transaction_date: dayjs().toISOString(),
      due_date: '',
      terms_and_instructions: '',
    },
  });

  // ---------- mutation ----------
  const addInvoiceSale = useMutation({
    mutationFn: (values: SaleInvoiceFormValues) =>
      posSaleInvoicesApi.create({
        ...values,
        id: Number(sale.id),
        is_instant_sale: sale.is_instant_sale || false,
        vat_percentage: sale.vat_percentage,
      }),
    onSuccess: (data) => {
      invalidate({ saleId: sale.id, invoices: true, deliveryNotes: true });
      onSaved(data?.message ?? '');
      onClose();
    },
    onError: (error) => {
      if (!applyServerErrors(error, setError, SERVER_FIELDS)) {
        setNotice(getErrorMessage(error, x.common.somethingWentWrong));
      }
    },
  });

  return (
    <InvoiceDialogLayout
      title={t.title}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose}>{t.buttons.cancel}</Button>
          <Button
            mode="contained"
            loading={addInvoiceSale.isPending}
            disabled={
              addInvoiceSale.isPending || (!sale.is_instant_sale && !(saleItems.length > 0))
            }
            onPress={() => void handleSubmit((values) => addInvoiceSale.mutate(values))()}
          >
            {t.buttons.invoice}
          </Button>
        </>
      }
    >
      <SaleInvoiceTopInformation
        sale={sale}
        control={control}
        setIsRetrieving={setIsRetrieving}
        saleItems={saleItems}
        setSaleItems={setSaleItems}
        onNotice={setNotice}
      />
      <SaleInvoiceItems isRetrieving={isRetrieving} saleItems={saleItems} />
    </InvoiceDialogLayout>
  );
}
