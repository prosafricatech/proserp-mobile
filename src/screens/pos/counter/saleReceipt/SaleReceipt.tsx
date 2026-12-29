import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import { posSalesApi } from '../../../../api/modules/pos/sales/services';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../auth/AuthProvider';
import type { Organization } from '../../../../auth/types';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { sharePdf } from '../../../../lib/files/share';
import { counterKeys } from '../counterQueries';
import { THERMAL_PAGE } from '../saleHtml';
import SaleReceiptOnScreen from './SaleReceiptOnScreen';
import { saleReceiptHtml, vfdReceiptOf } from './saleReceiptHtml';

const t = dictionary.posExtra.counter.receipt;

type FormValues = {
  customer_tin: string;
  customer_vrn: string;
  customer_name: string;
};

// Web validates the TIN only when one is given: its digits must be exactly nine.
const schema = yup.object({
  customer_tin: yup
    .string()
    .default('')
    .test('tin', t.tinDigits, (value) => {
      if (!value) return true;
      const sanitizedValue = value.replace(/\D/g, '');
      return sanitizedValue.length === 9 && /^\d{9}$/.test(sanitizedValue);
    }),
  customer_vrn: yup.string().default(''),
  customer_name: yup.string().default(''),
});

type Props = {
  organization: Organization;
  sale: SalesOrder;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/saleReceipt/SaleReceipt.tsx (the "Receipt" tab). A
// TRA-connected organization reviews the customer's TIN, VRN and name and posts the sale to
// the VFD; otherwise, and once posted, the 80mm receipt is shared as a PDF (web's
// PDFContent shows a download link on phones).
export default function SaleReceipt({ organization, sale, onClose, onNotice }: Props) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const vfd = vfdReceiptOf(sale);
  const canPostVfd = !!organization.is_tra_connected && !vfd;
  const [sharing, setSharing] = useState(false);

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      customer_tin: sale.stakeholder?.tin || '',
      customer_vrn: sale.stakeholder?.vrn || '',
      customer_name: sale.stakeholder?.name || '',
    },
  });

  // ---- Post to VFD (web postSaleToVFD) ----
  const postToVfd = useMutation({
    mutationFn: (values: FormValues) =>
      posSalesApi.postToVfd({
        // WEB-QUIRK: the TIN is validated on its digits but sent exactly as typed.
        ...values,
        id: sale.id?.toString() || '',
        vat_percentage: sale.vat_percentage || 0,
        items: sale.sale_items || [],
      }),
    // Web shows no success message: the dialog reloads the sale and offers the legal receipt.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: counterKeys.sale(organizationId, sale.id) });
      void queryClient.invalidateQueries({ queryKey: counterKeys.counterSales(organizationId) });
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (field === 'customer_tin' || field === 'customer_vrn' || field === 'customer_name') {
          setError(field as Path<FormValues>, { message });
        }
      });
      onNotice(getErrorMessage(error));
    },
  });

  // ---- Receipt PDF (web PDFContent + SaleReceiptPDF) ----
  const fileName = vfd ? `Receipt ${vfd.verification_code}` : `Receipt ${sale.saleNo}`;
  const showPdf = !organization.is_tra_connected || !!vfd;

  const shareReceipt = async () => {
    setSharing(true);
    try {
      await sharePdf(saleReceiptHtml(sale, organization), `${fileName}.pdf`, THERMAL_PAGE);
    } catch {
      onNotice(t.pdfFailed);
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={styles.wrap}>
      {canPostVfd ? (
        <View style={styles.fields}>
          <TextField control={control} name="customer_tin" label={t.customerTin} />
          <TextField control={control} name="customer_vrn" label={t.customerVrn} />
          <TextField control={control} name="customer_name" label={t.customerName} />
        </View>
      ) : null}

      {canPostVfd ? <SaleReceiptOnScreen sale={sale} /> : null}

      {showPdf ? (
        <View style={styles.download}>
          <Button
            mode="outlined"
            icon="file-pdf-box"
            loading={sharing}
            disabled={sharing}
            onPress={() => void shareReceipt()}
          >
            {format(t.downloadPdf, { fileName })}
          </Button>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button mode="outlined" compact onPress={onClose}>
          {t.close}
        </Button>
        {canPostVfd ? (
          <Button
            mode="contained"
            compact
            loading={postToVfd.isPending}
            disabled={postToVfd.isPending}
            onPress={() => void handleSubmit((values) => postToVfd.mutate(values))()}
          >
            {t.postVfd}
          </Button>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  fields: { gap: 4 },
  download: { alignItems: 'center', paddingVertical: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
});
