import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Button, Card, Modal, Portal, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type {
  ApprovedRequisition,
  ApprovedRequisitionDetails,
} from '../../../../api/modules/processApproval/approvedRequisitions/services';
import { requisitionsApi } from '../../../../api/modules/processApproval/requisitions/services';
import { storeIssuesApi } from '../../../../api/modules/procurement/storeIssues/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.approvedRequisitions.issues;
const m = t.messages;

type IssueType = 'consume' | 'transfer';

type IssueLine = {
  id: number;
  product?: { id?: number; name?: string };
  store?: { id?: number; name?: string };
  measurement_unit?: { id?: number; symbol?: string; allows_fractional?: boolean };
  unissued_quantity: number;
  issue_quantity: number;
  // 'consume' expenses the stock to the requesting cost center; 'transfer' moves it to
  // another store (for a requester who runs their own store).
  issue_type: IssueType;
  destination_store: { id: number; name: string } | null;
};

type Props = {
  approvedRequisition: ApprovedRequisition;
  approvedDetails?: ApprovedRequisitionDetails;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// The approval's STOCK lines that still have something to issue.
const stockLines = (details?: ApprovedRequisitionDetails): IssueLine[] =>
  (details?.items ?? [])
    .filter(
      (item) =>
        String(item.fulfillment_type || '').toUpperCase() === 'STOCK' &&
        Number(item.unissued_quantity || 0) > 0
    )
    .map((item) => ({
      id: Number(item.id),
      product: item.product,
      store: item.store,
      measurement_unit: item.measurement_unit as IssueLine['measurement_unit'],
      unissued_quantity: Number(item.unissued_quantity || 0),
      issue_quantity: Number(item.unissued_quantity || 0),
      issue_type: 'consume',
      destination_store: null,
    }));

// Port of live-repo approvedIssue/form/ApprovedIssueForm.tsx.
export default function ApprovedIssueForm({
  approvedRequisition,
  approvedDetails,
  onDismiss,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [issueDate, setIssueDate] = useState<string | null>(dayjs().toISOString());
  const [reference, setReference] = useState('');
  const [narration, setNarration] = useState('');
  const [items, setItems] = useState<IssueLine[]>(() => stockLines(approvedDetails));

  const needsStores = items.some((item) => item.issue_type === 'transfer');
  const storesQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'formOptions', 'stores'],
    queryFn: requisitionsApi.storeOptions,
    enabled: needsStores,
  });

  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof storeIssuesApi.issue>[1]) =>
      storeIssuesApi.issue(approvedRequisition.id, payload),
    onSuccess: (response) => {
      onNotice(response?.message || m.issuedSuccess);
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedIssues', approvedRequisition.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedRequisitions'],
      });
      void queryClient.invalidateQueries({
        queryKey: [
          'processApproval',
          organizationId,
          'approvedRequisitionDetails',
          approvedRequisition.id,
        ],
      });
      onDismiss();
    },
    onError: (error) => {
      const message = isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      onNotice(message || m.issueFailed);
    },
  });

  const changeItem = (index: number, patch: Partial<IssueLine>) =>
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const submit = () => {
    const itemsToIssue = items.filter((item) => Number(item.issue_quantity || 0) > 0);
    if (itemsToIssue.length === 0) {
      onNotice(m.enterQuantity);
      return;
    }
    const invalidItem = items.find(
      (item) => Number(item.issue_quantity || 0) > Number(item.unissued_quantity || 0)
    );
    if (invalidItem) {
      onNotice(m.exceedsUnissued.replace('{product}', invalidItem.product?.name || m.selectedItem));
      return;
    }
    const missingDestination = itemsToIssue.find(
      (item) => item.issue_type === 'transfer' && !item.destination_store?.id
    );
    if (missingDestination) {
      onNotice(
        m.selectDestination.replace(
          '{product}',
          missingDestination.product?.name || m.theSelectedItem
        )
      );
      return;
    }
    const fractional = itemsToIssue.find(
      (item) =>
        !Number.isInteger(Number(item.issue_quantity)) &&
        item.measurement_unit?.allows_fractional === false
    );
    if (fractional) {
      onNotice(m.wholeUnits.replace('{product}', fractional.product?.name || m.thisProduct));
      return;
    }
    mutation.mutate({
      issue_date: issueDate ?? dayjs().toISOString(),
      narration: narration || undefined,
      reference: reference || undefined,
      items: itemsToIssue.map((item) => ({
        requisition_approval_product_item_id: Number(item.id),
        quantity: Number(item.issue_quantity || 0),
        issue_type: item.issue_type,
        destination_store_id:
          item.issue_type === 'transfer' ? item.destination_store?.id : undefined,
      })),
    });
  };

  const issueTypeOptions = [
    { value: 'consume', label: t.consume },
    { value: 'transfer', label: t.transfer },
  ];

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.title} />
            <Appbar.Action icon="close" accessibilityLabel={t.cancel} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            {items.length === 0 ? (
              <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
                <Card.Content>
                  <Text style={{ color: palette.info }}>{t.noLines}</Text>
                </Card.Content>
              </Card>
            ) : (
              <>
                <DateTimeInput label={t.issueDate} value={issueDate} onChange={setIssueDate} />
                <TextInput
                  mode="outlined"
                  label={t.reference}
                  value={reference}
                  onChangeText={setReference}
                />
                <TextInput
                  mode="outlined"
                  label={t.narration}
                  value={narration}
                  onChangeText={setNarration}
                />
                {items.map((item, index) => {
                  // StoreSelector excludeStores: the line's own store can't receive the transfer.
                  const destinationOptions = (storesQuery.data ?? [])
                    .filter((store) => store.id !== item.store?.id)
                    .map((store) => ({ value: String(store.id), label: store.name }));
                  return (
                    <Card key={item.id} mode="outlined" style={{ backgroundColor: palette.paper }}>
                      <Card.Content style={styles.item}>
                        <Text
                          style={styles.bold}
                        >{`${index + 1}. ${item.product?.name ?? ''}`}</Text>
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {`${t.unissued} ${item.unissued_quantity.toLocaleString()} ${
                            item.measurement_unit?.symbol || ''
                          }`}
                        </Text>
                        <NumberInput
                          label={t.issueQuantity}
                          value={item.issue_quantity}
                          onChange={(value) => changeItem(index, { issue_quantity: value || 0 })}
                        />
                        <SelectInput
                          label={t.issueAs}
                          options={issueTypeOptions}
                          value={item.issue_type}
                          onChange={(option) => {
                            const issueType = option.value as IssueType;
                            changeItem(index, {
                              issue_type: issueType,
                              destination_store:
                                issueType === 'consume' ? null : item.destination_store,
                            });
                          }}
                        />
                        {item.issue_type === 'transfer' ? (
                          <SelectInput
                            label={t.destinationStore}
                            options={destinationOptions}
                            value={item.destination_store ? String(item.destination_store.id) : ''}
                            onChange={(option) =>
                              changeItem(index, {
                                destination_store: {
                                  id: Number(option.value),
                                  name: option.label,
                                },
                              })
                            }
                          />
                        ) : null}
                      </Card.Content>
                    </Card>
                  );
                })}
              </>
            )}
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={mutation.isPending}>
              {t.cancel}
            </Button>
            <Button
              mode="contained"
              buttonColor={palette.success}
              onPress={submit}
              loading={mutation.isPending}
              disabled={items.length === 0 || mutation.isPending}
            >
              {t.issue}
            </Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  item: { gap: 8 },
  bold: { fontFamily: fonts.semiBold },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
