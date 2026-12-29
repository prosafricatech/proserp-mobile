// Port of live-repo assetBookings/AssetBookingCalendar.tsx (below its page gates, which are in
// AssetBookings): the bookings calendar with web's asset filter, "New Booking" button and
// react-big-calendar toolbar (Back, Today, Next, the range label and the month / week / day /
// agenda views). The visible range asks GET /asset-bookings/calendar for its days; a tapped
// booking opens its detail, a tapped empty slot or "New Booking" the booking form.

import dayjs from 'dayjs';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  Button,
  IconButton,
  Portal,
  ProgressBar,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AssetBooking } from '../../api/modules/assetBookings/types';
import type { BookableAssetDetail } from '../../api/modules/assets/types';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState } from '../../components/common/ScreenState';
import { SelectInput, type SelectOption } from '../../components/form/SelectField';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import AssetBookingDetail from './AssetBookingDetail';
import AssetBookingForm, { type BookingFormDefaults } from './AssetBookingForm';
import { useBookingAssetOptions, useBookingsCalendar } from './assetBookingQueries';
import BookingCalendar from './BookingCalendar';
import {
  assetCodeLabel,
  CALENDAR_MODES,
  DATE_FORMAT,
  rangeTitle,
  slotPeriod,
  stepAnchor,
  visibleRange,
  type CalendarMode,
} from './bookingCalendarModel';

const t = dictionary.assetBookings.bookings;
const NO_ASSETS: BookableAssetDetail[] = [];
const NO_BOOKINGS: AssetBooking[] = [];

// The mode switcher's labels: web's view names (the library's 'schedule' is web's agenda).
const MODE_LABELS: Record<CalendarMode, string> = {
  month: t.calendar.labels.views.month,
  week: t.calendar.labels.views.week,
  day: t.calendar.labels.views.day,
  schedule: t.calendar.labels.views.agenda,
};

/** The booking form to show: a booking to edit, or a new one with what the calendar fills in. */
type FormRequest = { booking?: AssetBooking; defaults?: BookingFormDefaults };

export default function AssetBookingsContent() {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { checkOrganizationPermission } = useAuth();
  const canCreate = checkOrganizationPermission([PERMISSIONS.ASSET_BOOKINGS_CREATE]);

  // ---------- calendar state ----------

  // Web opens the agenda below its sm breakpoint (600 wide: every phone), where the week and day
  // asset columns are unusable, and the month elsewhere.
  const [mode, setMode] = useState<CalendarMode>(() => (width < 600 ? 'schedule' : 'month'));
  const [anchorDay, setAnchorDay] = useState(() => dayjs().format(DATE_FORMAT));
  const [assetFilter, setAssetFilter] = useState<number | 'all'>('all');
  const [calendarHeight, setCalendarHeight] = useState(0);

  // ---------- dialogs and feedback ----------

  const [formRequest, setFormRequest] = useState<FormRequest | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<AssetBooking | null>(null);
  const [notice, setNotice] = useState('');

  // ---------- queries ----------

  const assetsQuery = useBookingAssetOptions();
  const assets = assetsQuery.data ?? NO_ASSETS;

  // Deviation: on a phone web's first range is the current month although it shows the agenda
  // (its view switch reports no range); mobile always asks for the days on screen.
  const calendarParams = useMemo(() => {
    const { from, to } = visibleRange(mode, anchorDay);
    return {
      from: from.format(DATE_FORMAT),
      to: to.format(DATE_FORMAT),
      asset_detail_id: assetFilter === 'all' ? undefined : [assetFilter],
    };
  }, [anchorDay, assetFilter, mode]);

  const calendarQuery = useBookingsCalendar(calendarParams);
  const bookings = calendarQuery.data ?? NO_BOOKINGS;

  // Web's asset filter: all assets, or one.
  const assetChoices = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: t.calendar.labels.allAssets },
      ...assets.map((asset) => ({ value: String(asset.id), label: assetCodeLabel(asset) })),
    ],
    [assets]
  );

  // ---------- calendar handlers ----------

  // Web handleSelectSlot (only with the create permission): a new booking for the slot.
  const handlePressSlot = useCallback(
    (date: Date) => {
      // Deviation: web's week and day slots belong to an asset's column, which fills in the
      // asset; the library has one column, so the asset is filled in when the filter shows one.
      const asset =
        mode !== 'month' && assetFilter !== 'all'
          ? (assets.find((item) => item.id === assetFilter) ?? null)
          : null;

      setSelectedBooking(null);
      setFormRequest({ defaults: { ...slotPeriod(mode, date), asset } });
    },
    [assetFilter, assets, mode]
  );

  // react-big-calendar's drill-down: the day view of that day.
  const handleDrillDown = useCallback((day: string) => {
    setMode('day');
    setAnchorDay(day);
  }, []);

  const closeForm = () => {
    setFormRequest(null);
    setSelectedBooking(null);
  };

  // ---------- calendar area: offline, error, web's empty agenda, or the calendar ----------

  const renderCalendar = () => {
    if (isUnavailableOffline(calendarQuery)) {
      return <EmptyState message={dictionary.offline.notAvailableOffline} />;
    }
    if (calendarQuery.isError) {
      return <ErrorState error={calendarQuery.error} onRetry={() => calendarQuery.refetch()} />;
    }
    if (mode === 'schedule' && !calendarQuery.isLoading && bookings.length === 0) {
      return <EmptyState message={t.calendarToolbar.noEventsInRange} />;
    }
    if (calendarHeight <= 0) return null;

    return (
      <BookingCalendar
        mode={mode}
        anchorDay={anchorDay}
        bookings={bookings}
        height={calendarHeight}
        onPressBooking={setSelectedBooking}
        onPressSlot={canCreate ? handlePressSlot : undefined}
        onDrillDown={handleDrillDown}
        onSwipe={setAnchorDay}
      />
    );
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: palette.background, paddingBottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <View style={styles.heading}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.calendar.labels.listHeader}
        </Text>
        {canCreate ? (
          <Button
            icon="plus"
            mode="contained"
            onPress={() => {
              setSelectedBooking(null);
              setFormRequest({});
            }}
          >
            {t.calendar.labels.newBooking}
          </Button>
        ) : null}
      </View>

      <SelectInput
        label={t.calendar.labels.asset}
        options={assetChoices}
        value={String(assetFilter)}
        onChange={(option) => setAssetFilter(option.value === 'all' ? 'all' : Number(option.value))}
      />

      <SegmentedButtons
        value={mode}
        onValueChange={(next) => setMode(next as CalendarMode)}
        buttons={CALENDAR_MODES.map((value) => ({
          value,
          label: MODE_LABELS[value],
          labelStyle: styles.modeLabel,
        }))}
      />

      <View style={styles.toolbar}>
        <IconButton
          icon="chevron-left"
          accessibilityLabel={t.calendarToolbar.previous}
          onPress={() => setAnchorDay(stepAnchor(mode, anchorDay, -1))}
          style={styles.navButton}
        />
        <Text
          variant="titleSmall"
          numberOfLines={2}
          style={[styles.rangeTitle, { color: palette.textPrimary }]}
        >
          {rangeTitle(mode, anchorDay)}
        </Text>
        <IconButton
          icon="chevron-right"
          accessibilityLabel={t.calendarToolbar.next}
          onPress={() => setAnchorDay(stepAnchor(mode, anchorDay, 1))}
          style={styles.navButton}
        />
        <Button mode="outlined" compact onPress={() => setAnchorDay(dayjs().format(DATE_FORMAT))}>
          {t.calendarToolbar.today}
        </Button>
      </View>

      <ProgressBar indeterminate visible={calendarQuery.isLoading} color={palette.primary} />

      <View
        style={[styles.calendar, { backgroundColor: palette.paper }]}
        onLayout={(event) => setCalendarHeight(Math.floor(event.nativeEvent.layout.height))}
      >
        {renderCalendar()}
      </View>

      {selectedBooking && !formRequest ? (
        <AssetBookingDetail
          key={selectedBooking.id}
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onEdit={() => setFormRequest({ booking: selectedBooking })}
          onSaved={(message) => {
            setSelectedBooking(null);
            setNotice(message);
          }}
        />
      ) : null}

      {formRequest ? (
        <AssetBookingForm
          booking={formRequest.booking}
          defaults={formRequest.defaults}
          onClose={closeForm}
          onSaved={(message) => {
            closeForm();
            setNotice(message);
          }}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  title: { fontFamily: fonts.bold, flexShrink: 1 },
  modeLabel: { fontFamily: fonts.medium },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  navButton: { width: 44, height: 44, margin: 0 },
  rangeTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.semiBold },
  calendar: { flex: 1, marginTop: 4, borderRadius: 8, overflow: 'hidden' },
});
