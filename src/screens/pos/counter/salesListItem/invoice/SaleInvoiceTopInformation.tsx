import { useQuery } from '@tanstack/react-query';
import React, { useRef } from 'react';
import { Controller, useWatch, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Checkbox, Chip, HelperText, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { posDeliveryNotesApi } from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { currencyAmount, useInvoiceKeys, useTermsAndInstructions } from './invoiceQueries';
import { SummaryCard } from './invoiceParts';
import type { SaleInvoiceFormValues } from './SaleInvoiceForm';
import type { InvoiceLine } from './SaleInvoiceItems';
import TermsAndInstructionsField from './TermsAndInstructionsField';

const t = dictionary.pos.forms.counter.invoice;
const x = dictionary.posExtra.invoices;

type Props = {
  sale: SalesOrder;
  control: Control<SaleInvoiceFormValues>;
  setIsRetrieving: (value: boolean) => void;
  saleItems: InvoiceLine[];
  setSaleItems: (items: InvoiceLine[]) => void;
  onNotice: (message: string) => void;
};

// Port of live-repo invoice/SaleInvoiceTopInformation.tsx: the invoice fields, the delivery
// notes to invoice (non-instant sales) and the Summary.
export default function SaleInvoiceTopInformation({
  sale,
  control,
  setIsRetrieving,
  saleItems,
  setSaleItems,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const keys = useInvoiceKeys();
  const saleId = Number(sale.id);

  // Safe access with fallback
  const currencyCode = sale?.currency?.code || 'USD';

  // ---------- queries ----------
  // Shared with the Dispatches tab (same key and service). Web reads them fresh each time the
  // form opens.
  const deliveryNotesQuery = useQuery({
    queryKey: keys.saleDeliveryNotes(saleId),
    queryFn: () => posDeliveryNotesApi.list(saleId),
    enabled: !!sale?.id && !sale?.is_instant_sale,
    refetchOnMount: 'always',
  });
  const invoiceableNotes = (deliveryNotesQuery.data ?? []).filter((note) => !note.is_invoiced);

  const termsQuery = useTermsAndInstructions();

  const transactionDate = useWatch({ control, name: 'transaction_date' });

  // ---------- delivery note lines ----------
  // Only the latest selection may fill the list; a slower earlier request must not overwrite it.
  const latestRequest = useRef(0);
  const retrieveDeliveryNotesSalesItems = async (deliveryNoteIdsToInvoice: number[]) => {
    const requestId = ++latestRequest.current;
    if (!sale?.is_instant_sale && deliveryNoteIdsToInvoice?.length > 0) {
      setIsRetrieving(true);
      try {
        const deliveryNotesSalesItems = await posDeliveryNotesApi.invoiceItems({
          delivery_note_ids: deliveryNoteIdsToInvoice,
        });
        if (requestId !== latestRequest.current) return;
        // Every delivery note keeps its own lines, even for the same product, in the order selected.
        const order = new Map(deliveryNoteIdsToInvoice.map((id, index) => [id, index]));
        const fetchedItems = [...deliveryNotesSalesItems]
          .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
          .flatMap((note) =>
            (note.items ?? []).map((item) => ({ ...item, delivery_no: note.deliveryNo }))
          );
        setSaleItems(fetchedItems);
      } catch (error) {
        // Web only logs this failure; mobile also says so.
        if (requestId === latestRequest.current) {
          onNotice(getErrorMessage(error, x.common.somethingWentWrong));
        }
      } finally {
        if (requestId === latestRequest.current) setIsRetrieving(false);
      }
    } else if (!sale?.is_instant_sale) {
      setIsRetrieving(false);
      setSaleItems([]);
    }
  };

  // ---------- amounts ----------
  const { total: totalAmount, vatable: vatableAmount } = saleItems.reduce(
    (acc, item) => {
      const itemTotal = (item.rate || 0) * (item.quantity || 0);
      acc.total += itemTotal;
      if (Number(item.product?.vat_exempted) !== 1) {
        acc.vatable += itemTotal;
      }
      return acc;
    },
    { total: 0, vatable: 0 }
  );

  // VAT calculations
  const vatRegistered = !!organization?.settings?.vat_registered;
  const vatPercentage = parseFloat(String(sale?.vat_percentage)) || 0;
  const vatAmount = (vatableAmount * vatPercentage) / 100;
  const grandTotal = totalAmount + vatAmount;

  const showPostVfd =
    !!organization?.is_tra_connected &&
    (!organization?.is_vat_registered || (sale?.vat_amount || 0) > 0);

  if (termsQuery.isLoading || (deliveryNotesQuery.isLoading && !sale?.is_instant_sale)) {
    return <ProgressBar indeterminate color={palette.primary} style={styles.progress} />;
  }

  return (
    <View style={styles.container}>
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

      {/* Delivery Notes (for non-instant sales) */}
      {!sale?.is_instant_sale ? (
        <Controller
          control={control}
          name="delivery_note_ids"
          render={({ field, fieldState }) => {
            const selectedIds = field.value ?? [];
            return (
              <View>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.labels.deliveryNote}
                </Text>
                {invoiceableNotes.length ? (
                  <View style={styles.chips}>
                    {invoiceableNotes.map((note) => {
                      const selected = selectedIds.includes(note.id);
                      return (
                        <Chip
                          key={note.id}
                          mode="outlined"
                          selected={selected}
                          showSelectedCheck
                          accessibilityState={{ selected }}
                          onPress={() => {
                            const next = selected
                              ? selectedIds.filter((id) => id !== note.id)
                              : [...selectedIds, note.id];
                            field.onChange(next);
                            void retrieveDeliveryNotesSalesItems(next);
                          }}
                        >
                          {note.deliveryNo}
                        </Chip>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={{ color: palette.textSecondary }}>{x.common.noOptions}</Text>
                )}
                {fieldState.error ? (
                  <HelperText type="error" visible>
                    {fieldState.error.message}
                  </HelperText>
                ) : null}
              </View>
            );
          }}
        />
      ) : null}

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

      {/* Tax Invoice Checkbox */}
      {showPostVfd ? (
        <Controller
          control={control}
          name="is_tax_invoice"
          render={({ field }) => (
            <Checkbox.Item
              label={t.labels.postVfd}
              status={field.value ? 'checked' : 'unchecked'}
              position="leading"
              mode="android"
              labelStyle={[styles.checkboxLabel, { color: palette.textPrimary }]}
              style={styles.checkbox}
              onPress={() => field.onChange(!field.value)}
            />
          )}
        />
      ) : null}

      {/* Summary Section */}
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
                  value: currencyAmount(vatAmount, currencyCode),
                },
                {
                  key: 'grandTotal',
                  label: t.labels.grandTotal,
                  value: currencyAmount(grandTotal, currencyCode),
                },
              ]
            : []),
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 4 },
  progress: { marginVertical: 16 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
});
