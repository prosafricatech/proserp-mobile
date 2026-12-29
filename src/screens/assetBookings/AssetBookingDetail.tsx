// Port of live-repo assetBookings/AssetBookingDetailDialog.tsx: a booking's code, status, asset,
// type, cost center or customer, period, rate, purpose, cancel reason and sale, with web's actions
// for its status and the user's permissions: delete, edit, confirm, link an existing sale (inline,
// with the customer's linkable sales), undo the sale link and cancel (inline, with a reason).
// Web's dialog goes full screen below the lg breakpoint, which is every phone.

import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../api/client';
import { assetBookingsApi } from '../../api/modules/assetBookings/services';
import type {
  AssetBooking,
  AssetBookingStatus,
  LinkableSale,
} from '../../api/modules/assetBookings/types';
import { useAuth } from '../../auth/AuthProvider';
import FullScreenDialog from '../../components/common/FullScreenDialog';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary } from '../../i18n';
import { fonts, type Palette } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import { useInvalidateBookingsCalendar, useLinkableSales } from './assetBookingQueries';
import { assetCodeLabel, chipTextOn } from './bookingCalendarModel';
import LinkableSaleField from './LinkableSaleField';

const t = dictionary.assetBookings.bookings;
const NO_SALES: LinkableSale[] = [];

// Web STATUS_COLORS: the MUI colour of each status chip ('default' is MUI's grey chip).
const STATUS_TONE: Record<AssetBookingStatus, keyof Palette | 'default'> = {
  draft: 'default',
  confirmed: 'info',
  ongoing: 'primary',
  completed: 'success',
  cancelled: 'error',
};

type Props = {
  booking: AssetBooking;
  onClose: () => void;
  /** Web onEdit: the booking form for this booking. */
  onEdit: () => void;
  /** An action succeeded: the owner closes the detail and shows the message. */
  onSaved: (message: string) => void;
};

export default function AssetBookingDetail({ booking, onClose, onEdit, onSaved }: Props) {
  const { palette, isDark } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const invalidateCalendar = useInvalidateBookingsCalendar();

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [linkingSale, setLinkingSale] = useState(false);
  const [selectedSale, setSelectedSale] = useState<LinkableSale | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- query: the sales the booking may be linked to ----------

  const salesQuery = useLinkableSales(
    {
      stakeholder_id: booking.stakeholder?.id ?? null,
      cost_center_id: booking.asset_detail?.cost_center_id ?? null,
      billing_product_id: booking.asset_detail?.billing_product_id ?? null,
    },
    // Web asks only while a sale is being picked, and only for a booking with a customer.
    linkingSale && Boolean(booking.stakeholder?.id)
  );
  const salesError = isUnavailableOffline(salesQuery)
    ? dictionary.offline.notAvailableOffline
    : salesQuery.isError
      ? getErrorMessage(salesQuery.error, dictionary.masters.common.failed)
      : undefined;

  // ---------- mutations: each shows its message, refreshes the calendar and closes ----------

  const finish = (message: string) => {
    invalidateCalendar();
    onSaved(message);
  };
  const fail = (error: unknown) =>
    setErrorMessage(getErrorMessage(error, dictionary.masters.common.failed));

  const confirmBooking = useMutation({
    mutationFn: () => assetBookingsApi.confirm(booking),
    onSuccess: (data) => finish(data?.message || t.form.messages.confirmSuccess),
    onError: fail,
  });

  const cancelBooking = useMutation({
    mutationFn: () => assetBookingsApi.cancel({ id: booking.id, cancel_reason: cancelReason }),
    onSuccess: (data) => finish(data?.message || t.form.messages.cancelSuccess),
    onError: fail,
  });

  const deleteBooking = useMutation({
    mutationFn: () => assetBookingsApi.remove(booking),
    onSuccess: (data) => finish(data?.message || t.form.messages.deleteSuccess),
    onError: fail,
  });

  const linkSale = useMutation({
    mutationFn: (sale: LinkableSale) =>
      assetBookingsApi.linkSale({ id: booking.id, sale_id: sale.id }),
    onSuccess: (data) => finish(data?.message || t.form.messages.linkSaleSuccess),
    onError: fail,
  });

  const unlinkSale = useMutation({
    mutationFn: () => assetBookingsApi.unlinkSale(booking),
    onSuccess: (data) => finish(data?.message || t.form.messages.unlinkSaleSuccess),
    onError: fail,
  });

  const busy =
    confirmBooking.isPending ||
    cancelBooking.isPending ||
    deleteBooking.isPending ||
    linkSale.isPending ||
    unlinkSale.isPending;

  // ---------- what the booking allows (web's status conditions and permission gates) ----------

  const { status } = booking;
  const isDraft = status === 'draft';
  const isActive = status === 'confirmed' || status === 'ongoing';
  const canEdit = checkOrganizationPermission([PERMISSIONS.ASSET_BOOKINGS_EDIT]);

  const showDelete = isDraft && checkOrganizationPermission([PERMISSIONS.ASSET_BOOKINGS_DELETE]);
  const showEdit = status !== 'cancelled' && status !== 'completed' && canEdit;
  const showConfirm = isDraft && checkOrganizationPermission([PERMISSIONS.ASSET_BOOKINGS_CONFIRM]);
  // WEB-QUIRK: offered for internal bookings too; without a customer no sales are asked for and
  // the picker says there are none.
  const showLinkSale = isActive && canEdit && !booking.sale_id;
  const showUnlinkSale = status === 'completed' && Boolean(booking.sale_id) && canEdit;
  const showCancel = isActive && checkOrganizationPermission([PERMISSIONS.ASSET_BOOKINGS_CANCEL]);

  // ---------- status chip ----------

  const tone = STATUS_TONE[status] ?? 'default';
  const greyChip = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.08)';
  const chipBackground = tone === 'default' ? greyChip : palette[tone];
  const chipText = tone === 'default' ? palette.textPrimary : chipTextOn(palette[tone]);

  // ---------- footer: web DialogActions for the current step ----------

  const footer = confirmingCancel ? (
    <>
      <Button onPress={() => setConfirmingCancel(false)} disabled={busy}>
        {t.cancelDialog.dismiss}
      </Button>
      <Button
        mode="contained"
        buttonColor={palette.error}
        textColor={palette.primaryContrast}
        loading={cancelBooking.isPending}
        disabled={busy}
        onPress={() => cancelBooking.mutate()}
      >
        {t.cancelDialog.confirm}
      </Button>
    </>
  ) : linkingSale ? (
    <>
      <Button onPress={() => setLinkingSale(false)} disabled={busy}>
        {t.form.buttons.cancel}
      </Button>
      <Button
        mode="contained"
        loading={linkSale.isPending}
        disabled={busy || !selectedSale}
        onPress={() => (selectedSale ? linkSale.mutate(selectedSale) : undefined)}
      >
        {t.linkSaleDialog.confirm}
      </Button>
    </>
  ) : (
    <>
      <Button onPress={onClose} disabled={busy}>
        {t.detail.buttons.close}
      </Button>
      {showDelete ? (
        // WEB-QUIRK: web deletes the draft at once; its "Delete this draft booking?" dialog
        // strings are never shown.
        <Button
          textColor={palette.error}
          loading={deleteBooking.isPending}
          disabled={busy}
          onPress={() => deleteBooking.mutate()}
        >
          {t.detail.buttons.delete}
        </Button>
      ) : null}
      {showEdit ? (
        <Button onPress={onEdit} disabled={busy}>
          {t.detail.buttons.edit}
        </Button>
      ) : null}
      {showConfirm ? (
        <Button
          mode="contained"
          loading={confirmBooking.isPending}
          disabled={busy}
          onPress={() => confirmBooking.mutate()}
        >
          {t.detail.buttons.confirm}
        </Button>
      ) : null}
      {showLinkSale ? (
        <Button mode="outlined" onPress={() => setLinkingSale(true)} disabled={busy}>
          {t.detail.buttons.linkSale}
        </Button>
      ) : null}
      {showUnlinkSale ? (
        <Button
          mode="outlined"
          textColor={palette.error}
          style={{ borderColor: palette.error }}
          loading={unlinkSale.isPending}
          disabled={busy}
          onPress={() => unlinkSale.mutate()}
        >
          {t.detail.buttons.unlinkSale}
        </Button>
      ) : null}
      {showCancel ? (
        <Button
          mode="contained"
          buttonColor={palette.error}
          textColor={palette.primaryContrast}
          onPress={() => setConfirmingCancel(true)}
          disabled={busy}
        >
          {t.detail.buttons.cancel}
        </Button>
      ) : null}
    </>
  );

  return (
    <FullScreenDialog
      title={booking.code}
      closeLabel={t.detail.buttons.close}
      onDismiss={onClose}
      dismissable={!busy}
      notice={errorMessage}
      onNoticeDismiss={() => setErrorMessage('')}
      footer={footer}
    >
      <Chip
        compact
        style={[styles.chip, { backgroundColor: chipBackground }]}
        textStyle={[styles.chipText, { color: chipText }]}
      >
        {t.detail.status[status] ?? status}
      </Chip>

      <DetailField label={t.detail.labels.asset} value={assetCodeLabel(booking.asset_detail)} />
      <DetailField
        label={t.detail.labels.type}
        value={t.calendar.event[booking.booking_type] ?? booking.booking_type}
      />
      {booking.booking_type === 'internal' ? (
        <DetailField label={t.detail.labels.costCenter} value={booking.cost_center?.name ?? '-'} />
      ) : null}
      {booking.booking_type === 'external' ? (
        <DetailField label={t.detail.labels.stakeholder} value={booking.stakeholder?.name ?? '-'} />
      ) : null}
      <DetailField
        label={t.detail.labels.period}
        value={`${dayjs(booking.start_at).format('DD MMM YYYY HH:mm')} — ${dayjs(
          booking.end_at
        ).format('DD MMM YYYY HH:mm')}`}
      />
      {booking.rate ? (
        <DetailField
          label={t.detail.labels.rate}
          value={`${Number(booking.rate).toLocaleString('en-US')} ${booking.currency?.code ?? ''}`}
        />
      ) : null}
      {booking.purpose ? (
        <DetailField label={t.detail.labels.purpose} value={booking.purpose} />
      ) : null}
      {status === 'cancelled' && booking.cancel_reason ? (
        <DetailField label={t.cancelDialog.reasonLabel} value={booking.cancel_reason} />
      ) : null}
      {booking.sale_id ? (
        <DetailField
          label={t.detail.labels.sale}
          value={`${t.detail.help.billed} — #${booking.sale_id}`}
        />
      ) : null}

      {confirmingCancel ? (
        <View style={styles.step}>
          <Text variant="bodyMedium" style={styles.stepTitle}>
            {t.cancelDialog.title}
          </Text>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.cancelDialog.content}
          </Text>
          <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
            {t.cancelDialog.reasonLabel}
          </Text>
          <TextInput
            mode="outlined"
            multiline
            numberOfLines={2}
            value={cancelReason}
            onChangeText={setCancelReason}
            accessibilityLabel={t.cancelDialog.reasonLabel}
            disabled={busy}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            contentStyle={styles.inputContent}
          />
        </View>
      ) : null}

      {linkingSale ? (
        <View style={styles.step}>
          <Text variant="bodyMedium" style={styles.stepTitle}>
            {t.linkSaleDialog.title}
          </Text>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.linkSaleDialog.help}
          </Text>
          <LinkableSaleField
            label={t.linkSaleDialog.saleIdLabel}
            sales={salesQuery.data ?? NO_SALES}
            loading={salesQuery.isLoading}
            value={selectedSale}
            onChange={setSelectedSale}
            emptyText={t.linkSaleDialog.noSales}
            error={salesError}
            disabled={busy}
          />
        </View>
      ) : null}
    </FullScreenDialog>
  );
}

// Web: a caption label over a body2 value.
function DetailField({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();

  return (
    <View>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start' },
  chipText: { fontFamily: fonts.medium },
  step: { gap: 6 },
  stepTitle: { fontFamily: fonts.semiBold },
  inputLabel: { fontFamily: fonts.semiBold, fontSize: 13, marginTop: 4 },
  outline: { borderRadius: 10 },
  inputContent: { fontFamily: fonts.regular },
});
