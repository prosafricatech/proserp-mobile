// Port of live-repo assetBookings/AssetBookingFormDialogContent.tsx: create or edit a booking. The
// asset, the booking type (fixed once saved), start and end, the cost center (internal) or the
// customer (external) and, for an external booking not yet billed, the existing sale to link it
// to; then the purpose. Saving runs web's steps: create or update, then, when a sale was picked,
// confirm the booking (a new one, or a draft) and link the sale. Dates go out as local
// YYYY-MM-DDTHH:mm:ss without a time zone, as web sends them.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { assetBookingsApi } from '../../api/modules/assetBookings/services';
import type {
  AssetBooking,
  AssetBookingPayload,
  AssetBookingType,
  LinkableSale,
} from '../../api/modules/assetBookings/types';
import type { BookableAssetDetail } from '../../api/modules/assets/types';
import type { Stakeholder } from '../../api/modules/masters/types';
import { useAuth } from '../../auth/AuthProvider';
import FormDialog from '../../components/common/FormDialog';
import DateTimeInput from '../../components/form/DateTimeInput';
import { costCenterOptions, type CostCenterLike } from '../../components/form/costCenterOptions';
import PickerField, { type PickerFieldOption } from '../../components/form/pickers/PickerField';
import { SelectInput, type SelectOption } from '../../components/form/SelectField';
import TextField from '../../components/form/TextField';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import { useStakeholderOptionsQuery } from '../masters/stakeholders/stakeholderQueries';
import { useInvalidateBookingsCalendar, useLinkableSales } from './assetBookingQueries';
import AssetDetailSelector from './AssetDetailSelector';
import { DATE_TIME_FORMAT } from './bookingCalendarModel';
import LinkableSaleField from './LinkableSaleField';

const t = dictionary.assetBookings.bookings;
const NO_SALES: LinkableSale[] = [];
const NO_STAKEHOLDERS: Stakeholder[] = [];

/** What the calendar fills in for a new booking (web formDefaults). */
export type BookingFormDefaults = {
  start?: string;
  end?: string;
  asset?: BookableAssetDetail | null;
};

type FormValues = AssetBookingPayload & { purpose: string };

const FIELDS: (keyof FormValues)[] = [
  'asset_detail_id',
  'booking_type',
  'cost_center_id',
  'stakeholder_id',
  'sale_id',
  'start_at',
  'end_at',
  'purpose',
];

// Web's options: External first, then Internal.
const BOOKING_TYPES: SelectOption[] = [
  { value: 'external', label: t.form.labels.external },
  { value: 'internal', label: t.form.labels.internal },
];

// Web StakeholderSelector getOptionLabel: "name (phone)".
const stakeholderLabel = (stakeholder: { name: string; phone?: string | null }) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

// Web validationSchema (yup 1 runs these object-form `.when` rules).
function bookingSchema(booking: AssetBooking | null) {
  const messages = t.form.errors.validation;
  const optionalId = () =>
    yup
      .number()
      .nullable()
      .transform((value, original) => (original === '' ? null : value));

  return yup.object({
    asset_detail_id: yup.number().required(messages.assetDetailId.required).positive(),
    booking_type: yup.string().required(messages.bookingType.required),
    cost_center_id: optionalId().when('booking_type', {
      is: 'internal',
      then: (schema) => schema.required(messages.costCenterId.required).positive(),
    }),
    stakeholder_id: optionalId().when('booking_type', {
      is: 'external',
      then: (schema) => schema.required(messages.stakeholderId.required).positive(),
    }),
    // An external booking must be tied to a real sale; one that is already billed keeps its sale.
    sale_id: optionalId().when('booking_type', {
      is: 'external',
      then: (schema) =>
        booking?.sale_id ? schema.nullable() : schema.required(messages.saleId.required).positive(),
    }),
    start_at: yup.string().required(messages.startAt.required),
    end_at: yup
      .string()
      .required(messages.endAt.required)
      .test('after-start', messages.endAt.afterStart, function (value) {
        const { start_at } = this.parent;
        return !start_at || !value || dayjs(value).isAfter(dayjs(start_at));
      }),
    purpose: yup.string().nullable(),
  });
}

type Props = {
  /** The booking to edit; a new booking without it. */
  booking?: AssetBooking;
  defaults?: BookingFormDefaults;
  onClose: () => void;
  /** Saved: the owner closes the form and shows the message. */
  onSaved: (message: string) => void;
};

export default function AssetBookingForm({ booking, defaults, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const invalidateCalendar = useInvalidateBookingsCalendar();
  const isEdit = Boolean(booking);

  const [selectedAsset, setSelectedAsset] = useState<BookableAssetDetail | null>(
    booking?.asset_detail ?? defaults?.asset ?? null
  );
  const [selectedSale, setSelectedSale] = useState<LinkableSale | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- form ----------

  const resolver = useMemo(
    () => yupResolver(bookingSchema(booking ?? null)) as unknown as Resolver<FormValues>,
    [booking]
  );

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver,
    defaultValues: {
      asset_detail_id: booking?.asset_detail?.id ?? defaults?.asset?.id ?? null,
      booking_type: booking?.booking_type ?? 'internal',
      cost_center_id: booking?.cost_center_id ?? null,
      stakeholder_id: booking?.stakeholder_id ?? null,
      sale_id: booking?.sale_id ?? null,
      start_at: booking?.start_at
        ? dayjs(booking.start_at).format(DATE_TIME_FORMAT)
        : (defaults?.start ?? ''),
      end_at: booking?.end_at
        ? dayjs(booking.end_at).format(DATE_TIME_FORMAT)
        : (defaults?.end ?? ''),
      purpose: booking?.purpose ?? '',
    },
  });

  const [bookingType, costCenterId, stakeholderId, startAt, endAt] = useWatch({
    control,
    name: ['booking_type', 'cost_center_id', 'stakeholder_id', 'start_at', 'end_at'],
  });
  const needsSaleLink = bookingType === 'external' && !booking?.sale_id;

  // ---------- queries ----------

  // Only the customer's sales from outlets of the asset's cost center (web). They are not
  // filtered by the asset's billing item; a sale without it is flagged instead.
  const salesQuery = useLinkableSales(
    {
      stakeholder_id: stakeholderId,
      cost_center_id: selectedAsset?.cost_center_id ?? null,
      billing_product_id: selectedAsset?.billing_product_id ?? null,
    },
    needsSaleLink && Boolean(stakeholderId)
  );

  // Web StakeholderSelectProvider (type 'all', key ['stakeholders', 'all']): the customers.
  const stakeholdersQuery = useStakeholderOptionsQuery('all');
  const stakeholders = stakeholdersQuery.data ?? NO_STAKEHOLDERS;

  const queryError = (query: typeof salesQuery | typeof stakeholdersQuery) =>
    isUnavailableOffline(query)
      ? dictionary.offline.notAvailableOffline
      : query.isError
        ? getErrorMessage(query.error, dictionary.masters.common.failed)
        : undefined;

  // ---------- options ----------

  // Web CostCenterSelector: the organization's cost centers; the booking's own one is shown even
  // when it is not among them (web's Autocomplete shows its defaultValue).
  const costCenterChoices = useMemo<PickerFieldOption[]>(() => {
    const centers: CostCenterLike[] = authOrganization?.costCenters ?? [];
    const own = booking?.cost_center;
    const missing = own && !centers.some((center) => String(center.id) === String(own.id));
    return costCenterOptions(missing ? [...centers, own] : centers).map((option) => ({
      key: option.value,
      label: option.label,
      description: option.description,
    }));
  }, [authOrganization?.costCenters, booking?.cost_center]);

  // Web StakeholderSelector (every stakeholder); the booking's own customer is kept in the list.
  const stakeholderChoices = useMemo<PickerFieldOption[]>(() => {
    const own = booking?.stakeholder;
    const missing = own && !stakeholders.some((item) => String(item.id) === String(own.id));
    const list: { id: number | string; name: string; phone?: string | null }[] = missing
      ? [...stakeholders, own]
      : stakeholders;
    return list.map((item) => ({ key: String(item.id), label: stakeholderLabel(item) }));
  }, [booking?.stakeholder, stakeholders]);

  const selectedCostCenter = costCenterChoices.find((item) => item.key === String(costCenterId));

  // Deviation: web's StakeholderSelector shows a "Cash Purchase", "Walk-in Customer" or
  // "Internal use" customer in an empty field without selecting it (the booking still has no
  // customer); mobile leaves the field empty until a customer is picked.
  const selectedStakeholder = stakeholderChoices.find((item) => item.key === String(stakeholderId));

  // ---------- save: web onSubmit ----------

  // The booking this form created when a later step (confirm, sale link) failed; see save.
  const createdDraft = useRef<{ id: number; confirmed: boolean } | null>(null);

  const save = useMutation({
    mutationFn: async (values: FormValues) => {
      // WEB-QUIRK: web posts every field as it stands, so after switching the booking type the
      // other type's cost center, customer or sale is sent as well.
      const payload: AssetBookingPayload = values;
      const saleToLink = values.booking_type === 'external' && !booking?.sale_id && values.sale_id;

      if (booking) {
        const updated = await assetBookingsApi.update({ ...payload, id: booking.id });
        if (saleToLink) {
          if (booking.status === 'draft') await assetBookingsApi.confirm(booking);
          await assetBookingsApi.linkSale({ id: booking.id, sale_id: saleToLink });
        }
        return updated?.message || t.form.messages.updateSuccess;
      }

      // Deviation (user decision, 2026-12-29): when the confirm or the sale link fails after a
      // create, web keeps the new booking (a draft), leaves the form open, and saving again
      // creates a second booking. Mobile remembers the booking it created: saving again updates
      // it, then confirms it (unless that step already passed) and links the sale.
      const draft = createdDraft.current;
      if (draft) {
        const updated = await assetBookingsApi.update({ ...payload, id: draft.id });
        if (saleToLink) {
          if (!draft.confirmed) {
            await assetBookingsApi.confirm(draft);
            draft.confirmed = true;
          }
          await assetBookingsApi.linkSale({ id: draft.id, sale_id: saleToLink });
        }
        return updated?.message || t.form.messages.createSuccess;
      }

      const created = await assetBookingsApi.create(payload);
      if (saleToLink) {
        createdDraft.current = { id: created.booking.id, confirmed: false };
        await assetBookingsApi.confirm(created.booking);
        createdDraft.current.confirmed = true;
        await assetBookingsApi.linkSale({ id: created.booking.id, sale_id: saleToLink });
      }
      return created?.message || t.form.messages.createSuccess;
    },
    onSuccess: (message) => {
      invalidateCalendar();
      onSaved(message);
    },
    onError: (error) => {
      // Deviation: a booking created before the failed step now shows on the calendar (web
      // refreshes nothing on an error).
      if (createdDraft.current) invalidateCalendar();
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FIELDS.includes(field as keyof FormValues)) {
          setError(field as keyof FormValues, { type: 'server', message });
        }
      });
      setErrorMessage(getErrorMessage(error, dictionary.masters.common.failed));
    },
  });

  // ---------- field changes (web onChange handlers) ----------

  const changeAsset = (asset: BookableAssetDetail | null) => {
    setValue('asset_detail_id', asset ? asset.id : null, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setSelectedAsset(asset);
    setSelectedSale(null);
    setValue('sale_id', null, { shouldValidate: true });
  };

  const changeStakeholder = (key: string | null) => {
    setValue('stakeholder_id', key === null ? null : Number(key), { shouldValidate: true });
    setSelectedSale(null);
    setValue('sale_id', null, { shouldValidate: true });
  };

  const changeSale = (sale: LinkableSale | null) => {
    setSelectedSale(sale);
    setValue('sale_id', sale ? sale.id : null, { shouldValidate: true });
  };

  // DateTimeInput answers an ISO instant; the form keeps local time without a zone.
  const changeDate = (name: 'start_at' | 'end_at', value: string | null) =>
    setValue(name, value ? dayjs(value).format(DATE_TIME_FORMAT) : '', { shouldValidate: true });

  return (
    <FormDialog
      title={isEdit ? t.form.editTitle : t.form.title}
      cancelLabel={t.form.buttons.cancel}
      submitLabel={t.form.buttons.save}
      submitting={save.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={handleSubmit((values) => save.mutate(values))}
    >
      <Text variant="titleSmall" style={[styles.section, { color: palette.textSecondary }]}>
        {t.form.sections.asset}
      </Text>

      <AssetDetailSelector
        label={t.form.labels.asset}
        value={selectedAsset}
        onChange={changeAsset}
        error={errors.asset_detail_id?.message}
      />

      <SelectInput
        label={t.form.labels.bookingType}
        options={BOOKING_TYPES}
        value={bookingType}
        disabled={isEdit}
        onChange={(option) =>
          setValue('booking_type', option.value as AssetBookingType, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />

      <Text variant="titleSmall" style={[styles.section, { color: palette.textSecondary }]}>
        {t.form.sections.schedule}
      </Text>

      <View style={styles.field}>
        <DateTimeInput
          label={t.form.labels.startAt}
          value={startAt || null}
          onChange={(value) => changeDate('start_at', value)}
          error={errors.start_at?.message}
        />
      </View>

      <View style={styles.field}>
        <DateTimeInput
          label={t.form.labels.endAt}
          value={endAt || null}
          onChange={(value) => changeDate('end_at', value)}
          error={errors.end_at?.message}
        />
      </View>

      {bookingType === 'internal' ? (
        <PickerField
          label={t.form.labels.costCenter}
          options={costCenterChoices}
          selectedKey={selectedCostCenter?.key ?? null}
          selectedLabel={selectedCostCenter?.label}
          onSelect={(key) =>
            setValue('cost_center_id', key === null ? null : Number(key), {
              shouldValidate: true,
            })
          }
          error={errors.cost_center_id?.message}
        />
      ) : null}

      {bookingType === 'external' ? (
        <PickerField
          label={t.form.labels.stakeholder}
          options={stakeholderChoices}
          selectedKey={selectedStakeholder?.key ?? null}
          selectedLabel={selectedStakeholder?.label}
          onSelect={changeStakeholder}
          loading={stakeholdersQuery.isLoading}
          error={errors.stakeholder_id?.message ?? queryError(stakeholdersQuery)}
        />
      ) : null}

      {needsSaleLink ? (
        <LinkableSaleField
          label={t.form.labels.linkSale}
          sales={salesQuery.data ?? NO_SALES}
          loading={salesQuery.isLoading}
          value={selectedSale}
          onChange={changeSale}
          disabled={!stakeholderId}
          emptyText={stakeholderId ? t.linkSaleDialog.noSales : t.form.help.pickCustomerFirst}
          error={errors.sale_id?.message ?? queryError(salesQuery)}
        />
      ) : null}

      <TextField
        control={control}
        name="purpose"
        label={t.form.labels.purpose}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.semiBold, marginTop: 4, marginBottom: 4 },
  field: { marginBottom: 12 },
});
