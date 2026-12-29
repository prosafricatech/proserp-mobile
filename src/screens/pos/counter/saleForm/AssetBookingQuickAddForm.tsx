import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, ProgressBar, Text } from 'react-native-paper';
import {
  posAssetBookingsApi,
  type AssetBookingPayload,
  type BookableAsset,
} from '../../../../api/modules/pos/assetBookings/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import NumberField from './NumberField';
import { saleFormKeys } from './saleFormTypes';

const t = dictionary.posExtra.saleForm.assetBookingQuickAdd;

type Props = {
  stakeholderId: number;
  currencyId?: number | null;
  // The outlet's cost center: only assets deployed there can be booked from it.
  costCenterId?: number | null;
  onAttach: (payload: AssetBookingPayload, asset: BookableAsset) => void;
  onCancel: () => void;
};

// Web AssetDetailSelector option label.
const assetLabel = (asset: BookableAsset) => {
  const name = asset.product_item?.identification || asset.product_item?.product?.item_name || '';
  return `${asset.code}${name ? ` — ${name}` : ''}`;
};

const backendDateTime = (value: string) => dayjs(value).format('YYYY-MM-DDTHH:mm:ss');

// Port of live-repo assetBookings/AssetBookingQuickAddForm.tsx: picks an asset, a period and
// a rate, and hands the booking to the sale form. Nothing is created here; the booking is
// created, confirmed and linked only once the sale saves. Availability is checked as soon as
// the asset and a full period are picked (web debounces typed dates; the pickers here are
// modal, so each pick checks at once).
export default function AssetBookingQuickAddForm({
  stakeholderId,
  currencyId,
  costCenterId = null,
  onAttach,
  onCancel,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [asset, setAsset] = useState<BookableAsset | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [endAt, setEndAt] = useState<string | null>(null);
  const [rate, setRate] = useState<number | null>(null);

  // ---------- queries ----------
  const assetsQuery = useQuery({
    queryKey: saleFormKeys.assetOptions(organizationId, costCenterId),
    queryFn: () => posAssetBookingsApi.assetOptions({ keyword: '', cost_center_id: costCenterId }),
  });
  const assets = useMemo(() => assetsQuery.data ?? [], [assetsQuery.data]);
  const assetOptions: SelectOption[] = useMemo(
    () => assets.map((option) => ({ value: String(option.id), label: assetLabel(option) })),
    [assets]
  );

  const hasValidRange = !!asset && !!startAt && !!endAt && dayjs(endAt).isAfter(dayjs(startAt));
  const range =
    hasValidRange && asset && startAt && endAt
      ? {
          asset_detail_id: asset.id,
          start_at: backendDateTime(startAt),
          end_at: backendDateTime(endAt),
        }
      : null;
  const availabilityQuery = useQuery({
    queryKey: saleFormKeys.assetAvailability(organizationId, range),
    queryFn: () => posAssetBookingsApi.checkAvailability(range!),
    enabled: !!range,
    staleTime: 0,
  });
  const checkingAvailability = availabilityQuery.isFetching;
  const isUnavailable = !!range && !!availabilityQuery.data && !availabilityQuery.data.available;

  // An asset with a billing product only gets its sale line when a rate is entered.
  const needsRateForBilling = !!asset?.billing_product_id && !rate;
  const canSubmit =
    hasValidRange && !checkingAvailability && !isUnavailable && !needsRateForBilling;

  return (
    <View style={[styles.container, { borderColor: palette.divider }]}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.titles.attachBooking}</Text>

      <View>
        <SelectInput
          label={t.labels.asset}
          options={assetOptions}
          value={asset ? String(asset.id) : ''}
          onChange={(option) =>
            setAsset(assets.find((candidate) => String(candidate.id) === option.value) ?? null)
          }
        />
        {assetsQuery.isLoading ? <ProgressBar indeterminate /> : null}
      </View>
      <DateTimeInput label={t.labels.start} value={startAt} onChange={setStartAt} />
      <DateTimeInput label={t.labels.end} value={endAt} onChange={setEndAt} />
      <NumberField label={t.labels.rate} value={rate} onChange={setRate} />

      {asset && !asset.billing_product_id ? (
        <Notice color={palette.info}>
          {format(t.messages.noBillingProduct, { code: asset.code })}
        </Notice>
      ) : null}
      {needsRateForBilling ? (
        <Notice color={palette.warning}>
          {format(t.messages.enterRate, {
            item: asset?.billing_product?.item_name || t.messages.theBillingProduct,
          })}
        </Notice>
      ) : null}
      {checkingAvailability ? (
        <View style={styles.checking}>
          <ActivityIndicator size="small" color={palette.primary} />
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.messages.checkingAvailability}
          </Text>
        </View>
      ) : null}
      {isUnavailable ? (
        <Notice color={palette.error}>
          {format(t.messages.alreadyBooked, {
            code: asset?.code ?? '',
            conflict: availabilityQuery.data?.conflicting_booking?.code
              ? ` (${availabilityQuery.data.conflicting_booking.code})`
              : '',
          })}
        </Notice>
      ) : null}

      <View style={styles.actions}>
        <Button onPress={onCancel}>{t.buttons.cancel}</Button>
        <Button
          mode="contained"
          disabled={!canSubmit}
          onPress={() => {
            if (!asset || !startAt || !endAt) return;
            onAttach(
              {
                asset_detail_id: asset.id,
                booking_type: 'external',
                stakeholder_id: stakeholderId,
                start_at: backendDateTime(startAt),
                end_at: backendDateTime(endAt),
                rate: rate || null,
                currency_id: rate ? (currencyId ?? 1) : null,
              },
              asset
            );
          }}
        >
          {t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

// Web <Alert>: a note bordered in the severity's color.
function Notice({ color, children }: { color: string; children: React.ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.notice, { borderColor: color }]}>
      <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 8, padding: 10, gap: 8 },
  title: { fontFamily: fonts.semiBold },
  checking: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notice: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 8, padding: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
