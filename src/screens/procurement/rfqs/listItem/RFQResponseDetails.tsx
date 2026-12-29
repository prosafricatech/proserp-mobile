import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, ProgressBar, Text } from 'react-native-paper';
import { rfqsApi } from '../../../../api/modules/procurement/rfqs/services';
import { ErrorState } from '../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { LabelValue, RfqModal, useRfqKeys } from '../rfqShared';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;

type Props = {
  responseId: number;
  onDismiss: () => void;
};

// The "Response Details" dialog of live-repo RFQListResponseTab.tsx and RFQDetail.tsx (both
// show the same GET /rfq-responses/{id} summary and quoted lines).
export default function RFQResponseDetails({ responseId, onDismiss }: Props) {
  const { palette } = useAppTheme();
  const keys = useRfqKeys();
  const responseQuery = useQuery({
    queryKey: keys.response(responseId),
    queryFn: () => rfqsApi.showResponse(responseId),
  });
  const response = responseQuery.data;
  const supplierName = response?.stakeholder?.name;

  return (
    <RfqModal
      title={
        supplierName
          ? format(extra.responses.detailsTitleFor, { name: supplierName })
          : extra.responses.detailsTitle
      }
      closeLabel={extra.responses.close}
      onDismiss={onDismiss}
      footer={<Button onPress={onDismiss}>{extra.responses.close}</Button>}
    >
      {responseQuery.isError ? (
        <ErrorState error={responseQuery.error} onRetry={() => void responseQuery.refetch()} />
      ) : !response ? (
        <ProgressBar indeterminate />
      ) : (
        <>
          <View style={styles.fields}>
            <LabelValue
              label={t.response.responseDate}
              value={readableDate(response.response_date, false)}
            />
            <LabelValue
              label={t.response.validityDate}
              value={response.validity_date ? readableDate(response.validity_date, false) : '-'}
            />
            <LabelValue
              label={extra.fields.currency}
              value={format(extra.responses.currencyValue, {
                name: response.currency?.name ?? '',
                code: response.currency?.code ?? '',
              })}
            />
            {response.remarks ? (
              <View style={styles.wide}>
                <LabelValue label={t.common.remarks} value={response.remarks} />
              </View>
            ) : null}
          </View>

          <Divider />

          {(response.items ?? []).map((item, index) => {
            const symbol = item.measurement_unit?.symbol ?? '';
            return (
              <View
                key={item.id ?? index}
                style={[styles.item, { borderColor: palette.divider }]}
                accessibilityLabel={t.common.product}
              >
                <Text style={[styles.itemName, { color: palette.textPrimary }]}>
                  {item.product?.item_name || item.product?.name || t.response.itemFallback}
                </Text>
                {item.remarks ? (
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {item.remarks}
                  </Text>
                ) : null}
                <View style={styles.fields}>
                  <LabelValue
                    label={extra.responses.requested}
                    value={`${item.requested_quantity ?? ''} ${symbol}`.trim()}
                  />
                  <LabelValue
                    label={extra.responses.quotedQty}
                    value={`${item.quantity ?? ''} ${symbol}`.trim()}
                  />
                  <LabelValue label={t.common.rate} value={item.rate?.toLocaleString() ?? ''} />
                  <LabelValue
                    label={extra.responses.vatPercent}
                    value={`${item.vat_percentage || 0}%`}
                  />
                  <LabelValue label={t.common.amount} value={item.amount?.toLocaleString() ?? ''} />
                  <LabelValue
                    label={t.response.item.deliveryDate}
                    value={item.delivery_date ? readableDate(item.delivery_date, false) : '-'}
                  />
                </View>
              </View>
            );
          })}
        </>
      )}
    </RfqModal>
  );
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  wide: { flexBasis: '100%' },
  item: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 6 },
  itemName: { fontFamily: fonts.semiBold },
});
