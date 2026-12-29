import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, IconButton, ProgressBar, Text } from 'react-native-paper';
import { rfqsApi } from '../../../../api/modules/procurement/rfqs/services';
import type { RFQ, RFQResponse } from '../../../../api/modules/procurement/rfqs/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { AlertBox, errorMessage, RfqModal, useRfqKeys } from '../rfqShared';
import RFQResponsesForm from './form/RFQResponsesForm';
import RFQResponseDetails from './RFQResponseDetails';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;
const tips = dictionary.tooltips;

type Props = {
  details: RFQ;
  rfqId: number;
  onNotice: (message: string) => void;
};

// Opens the response form once GET /rfq-responses/{id} has loaded (web shows a progress bar
// inside the dialog until then). The RFQ page reuses it.
export function EditResponse({
  responseId,
  details,
  rfqId,
  onDismiss,
  onSaved,
}: {
  responseId: number;
  details: RFQ;
  rfqId: number;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const keys = useRfqKeys();
  const responseQuery = useQuery({
    queryKey: keys.response(responseId),
    queryFn: () => rfqsApi.showResponse(responseId),
  });

  if (!responseQuery.data) {
    return (
      <RfqModal title={tips.editResponse} closeLabel={t.common.cancel} onDismiss={onDismiss}>
        {responseQuery.isError ? (
          <ErrorState error={responseQuery.error} onRetry={() => void responseQuery.refetch()} />
        ) : (
          <ProgressBar indeterminate />
        )}
      </RfqModal>
    );
  }
  return (
    <RFQResponsesForm
      rfqDetails={details}
      rfqId={rfqId}
      response={responseQuery.data}
      onDismiss={onDismiss}
      onSaved={onSaved}
    />
  );
}

// Port of live-repo procurement/rfqs/listItem/RFQListResponseTab.tsx: the responses of one RFQ
// with add (no permission gate on web), view, edit (RFQs:Edit) and delete (RFQs:Delete).
export default function RFQListResponseTab({ details, rfqId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const keys = useRfqKeys();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [editResponseId, setEditResponseId] = useState<number | null>(null);
  const [viewResponseId, setViewResponseId] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<RFQResponse | null>(null);

  const responses = details?.responses ?? [];
  const canEdit = checkOrganizationPermission(PERMISSIONS.RFQS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.RFQS_DELETE);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => rfqsApi.removeResponse(id),
    onSuccess: () => {
      onNotice(extra.responses.deleted);
      void queryClient.invalidateQueries({ queryKey: keys.detail(rfqId) });
      void queryClient.invalidateQueries({ queryKey: keys.list });
      void queryClient.invalidateQueries({ queryKey: keys.comparison(rfqId) });
      setToDelete(null);
    },
    onError: (error) => {
      onNotice(errorMessage(error, extra.responses.deleteFailed));
      setToDelete(null);
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <IconButton
          icon="plus"
          size={20}
          mode="outlined"
          accessibilityLabel={tips.addResponse}
          onPress={() => setAddOpen(true)}
        />
      </View>

      {responses.length > 0 ? (
        responses.map((response, index) => (
          <View key={response.id ?? index} style={[styles.row, { borderColor: palette.divider }]}>
            <Text style={[styles.index, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
            <View style={styles.body}>
              <Text style={[styles.name, { color: palette.textPrimary }]}>
                {response.stakeholder?.name || ''}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {`${t.response.responseDate}: ${
                  response.response_date ? readableDate(response.response_date, false) : ''
                }`}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {`${t.response.validityDate}: ${
                  response.validity_date ? readableDate(response.validity_date, false) : ''
                }`}
              </Text>
            </View>
            <View style={styles.actions}>
              <IconButton
                icon="eye-outline"
                size={20}
                accessibilityLabel={tips.viewResponse}
                onPress={() => response.id && setViewResponseId(response.id)}
              />
              {canEdit && !response.has_purchase_orders ? (
                <IconButton
                  icon="pencil-outline"
                  size={20}
                  accessibilityLabel={tips.editResponse}
                  onPress={() => response.id && setEditResponseId(response.id)}
                />
              ) : null}
              {canDelete && !response.has_purchase_orders ? (
                <IconButton
                  icon="delete-outline"
                  size={20}
                  iconColor={palette.error}
                  accessibilityLabel={tips.deleteResponse}
                  onPress={() => setToDelete(response)}
                />
              ) : null}
              {response.has_purchase_orders ? (
                <Chip
                  compact
                  mode="outlined"
                  style={{ borderColor: palette.success }}
                  textStyle={{ color: palette.success }}
                  accessibilityHint={tips.thisResponseHasAlreadyBeenUsed}
                >
                  {extra.responses.ordered}
                </Chip>
              ) : null}
            </View>
          </View>
        ))
      ) : (
        <AlertBox severity="info">{extra.responses.emptyWithHint}</AlertBox>
      )}

      {addOpen ? (
        <RFQResponsesForm
          rfqDetails={details}
          rfqId={rfqId}
          onDismiss={() => setAddOpen(false)}
          onSaved={onNotice}
        />
      ) : null}

      {editResponseId ? (
        <EditResponse
          responseId={editResponseId}
          details={details}
          rfqId={rfqId}
          onDismiss={() => setEditResponseId(null)}
          onSaved={onNotice}
        />
      ) : null}

      {viewResponseId ? (
        <RFQResponseDetails responseId={viewResponseId} onDismiss={() => setViewResponseId(null)} />
      ) : null}

      <ConfirmDialog
        visible={!!toDelete}
        title={extra.responses.deleteTitle}
        message={format(extra.responses.deleteMessage, {
          name: toDelete?.stakeholder?.name || extra.responses.thisSupplier,
        })}
        confirming={deleteMutation.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete?.id && deleteMutation.mutate(toDelete.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingVertical: 6,
    gap: 6,
  },
  index: { width: 24 },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.medium },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', maxWidth: '50%' },
});
