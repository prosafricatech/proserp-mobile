import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  purchaseOrdersApi,
  type CloseOrReopenPayload,
  type PurchaseOrder,
} from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { purchaseOrderKeys } from '../purchaseOrderQueries';

const t = dictionary.procurement.forms.purchases.closeOrReopen;
const extra = dictionary.procurementExtra.purchases;

type Props = {
  order: Pick<PurchaseOrder, 'id' | 'orderNo' | 'closure'>;
  isReOpen?: boolean;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo purchases/listItem/CloseOrReopenForm.jsx: closes an order (POST
// /purchase_orders/{id}/close) or re-opens a closed one (PUT /purchase_orders/{id}/reopen) at a
// date, with remarks.
export default function CloseOrReopenForm({ order, isReOpen = false, onClose, onNotice }: Props) {
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const dateField = isReOpen ? 'datetime_reopened' : 'datetime_closed';

  const [values, setValues] = useState<CloseOrReopenPayload>(() => ({
    id: order.id,
    closure_id: isReOpen ? (order.closure?.id ?? null) : null,
    datetime_closed: dayjs().toISOString(),
    datetime_reopened: dayjs().toISOString(),
    remarks: '',
  }));
  const [dateError, setDateError] = useState<string | undefined>();
  const [notice, setNotice] = useState('');

  // ---------- mutation ----------
  const saveMutation = useMutation({
    mutationFn: (payload: CloseOrReopenPayload) =>
      isReOpen ? purchaseOrdersApi.reopen(payload) : purchaseOrdersApi.close(payload),
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message || (isReOpen ? extra.messages.reopened : extra.messages.closed));
      void queryClient.invalidateQueries({ queryKey: purchaseOrderKeys.all(organizationId) });
    },
    onError: (error) => {
      const fieldError = getFieldErrors(error)[dateField];
      if (fieldError) setDateError(fieldError);
      setNotice(getErrorMessage(error));
    },
  });

  // ---------- submit ----------
  const submit = () => {
    // Web yup: the date of the chosen action is required.
    if (!values[dateField]) {
      setDateError(
        isReOpen
          ? t.errors.validation.reopeningDate.required
          : t.errors.validation.closingDate.required
      );
      return;
    }
    saveMutation.mutate(values);
  };

  return (
    <FullScreenDialog
      title={format(isReOpen ? t.titles.reopen : t.titles.close, { orderNo: order.orderNo })}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!saveMutation.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={saveMutation.isPending}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            loading={saveMutation.isPending}
            disabled={saveMutation.isPending}
            onPress={submit}
          >
            {t.buttons.submit}
          </Button>
        </>
      }
    >
      <DateTimeInput
        label={isReOpen ? t.labels.reopeningDate : t.labels.closingDate}
        value={values[dateField]}
        minDate={
          checkOrganizationPermission(PERMISSIONS.PURCHASES_BACKDATE)
            ? authOrganization?.organization.recording_start_date
            : dayjs().startOf('day').toISOString()
        }
        maxDate={
          checkOrganizationPermission(PERMISSIONS.PURCHASES_POSTDATE)
            ? dayjs().add(10, 'year').endOf('year').toISOString()
            : dayjs().endOf('day').toISOString()
        }
        error={dateError}
        onChange={(value) => {
          setValues((current) => ({ ...current, [dateField]: value }));
          setDateError(
            value
              ? undefined
              : isReOpen
                ? t.errors.validation.reopeningDate.required
                : t.errors.validation.closingDate.required
          );
        }}
      />
      <TextInput
        mode="outlined"
        label={t.labels.remarks}
        value={values.remarks}
        multiline
        style={styles.remarks}
        onChangeText={(remarks) => setValues((current) => ({ ...current, remarks }))}
      />
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  remarks: { minHeight: 72 },
});
