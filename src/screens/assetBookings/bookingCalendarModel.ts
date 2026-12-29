// Port of the data side of live-repo assetBookings/AssetBookingCalendar.tsx: web's status
// colours (STATUS_BG), event titles and asset labels, the range react-big-calendar reports through
// onRangeChange for each view (the calendar request's from and to), its toolbar's Back / Next steps
// and range labels, and the start and end a selected slot fills in (handleSelectSlot). Pure
// helpers; BookingCalendar draws them with react-native-big-calendar.

import dayjs, { type Dayjs, type ManipulateType } from 'dayjs';
import type { ICalendarEventBase } from 'react-native-big-calendar';
import type { AssetBooking, AssetBookingType } from '../../api/modules/assetBookings/types';
import type { BookableAssetDetail } from '../../api/modules/assets/types';

/**
 * Web's views month, week, day and agenda. react-native-big-calendar calls its agenda list
 * 'schedule'; its label is web's agenda label.
 */
export type CalendarMode = 'month' | 'week' | 'day' | 'schedule';

/** Web's view order (views={['month', 'week', 'day', 'agenda']}). */
export const CALENDAR_MODES: CalendarMode[] = ['month', 'week', 'day', 'schedule'];

/** The calendar request's from / to. */
export const DATE_FORMAT = 'YYYY-MM-DD';

/** What the booking form sends: local time without a time zone, as web sends it. */
export const DATE_TIME_FORMAT = 'YYYY-MM-DDTHH:mm:ss';

/** react-big-calendar's agenda `length`: it lists 30 days from its date and steps 30 days. */
const AGENDA_DAYS = 30;

// ---------- Status colours ----------

/** Web STATUS_BG: each booking is drawn in its status colour. */
const STATUS_BG: Record<string, string> = {
  draft: '#9e9e9e',
  confirmed: '#0288d1',
  ongoing: '#7b1fa2',
  completed: '#2e7d32',
  cancelled: '#c62828',
};

/** Web: STATUS_BG[status] ?? STATUS_BG.draft. */
export const statusBackground = (status: string) => STATUS_BG[status] ?? STATUS_BG.draft;

// WCAG relative luminance of a #RRGGBB colour.
const luminance = (hex: string) => {
  const value = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const channel = (shift: number) => {
    const level = ((value >> shift) & 255) / 255;
    return level <= 0.03928 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
};

/**
 * Black or white, whichever contrasts more with the #RRGGBB background.
 * Deviation: web writes white on every status colour; white on the draft grey and the confirmed
 * blue is hard to read at the calendar's small sizes, so those get black.
 */
export const readableTextOn = (hex: string) => {
  const light = luminance(hex) + 0.05;
  return light / 0.05 > 1.05 / light ? '#000000' : '#FFFFFF';
};

/**
 * The text on a coloured status chip of the #RRGGBB palette colour.
 * Deviation: web's theme writes white on every chip colour; white stays wherever it contrasts at
 * least 3:1 (MUI's own contrastThreshold) and the light info blue and the dark theme's green get
 * MUI's dark text instead.
 */
export const chipTextOn = (hex: string) =>
  1.05 / (luminance(hex) + 0.05) >= 3 ? '#FFFFFF' : 'rgba(0, 0, 0, 0.87)';

// ---------- Labels and titles ----------

type AssetLabelSource = Pick<BookableAssetDetail, 'code' | 'product_item'>;

/**
 * Web's asset filter options, week / day column titles and the detail's asset:
 * "code — identification".
 */
export const assetCodeLabel = (asset?: AssetLabelSource | null) => {
  const identification = asset?.product_item?.identification;
  return `${asset?.code ?? ''}${identification ? ` — ${identification}` : ''}`;
};

/** Web AssetDetailSelector getLabel: "code — identification (or the product's item name)". */
export const assetOptionLabel = (asset: AssetLabelSource) => {
  const name = asset.product_item?.identification || asset.product_item?.product?.item_name || '';
  return `${asset.code}${name ? ` — ${name}` : ''}`;
};

/**
 * Web's event title: who or what the booking is for (the customer, the cost center, else its
 * type), then which asset (its identification, else the product's item name), then its code.
 */
export function bookingTitle(booking: AssetBooking, typeLabels: Record<AssetBookingType, string>) {
  const identifier =
    booking.stakeholder?.name ?? booking.cost_center?.name ?? typeLabels[booking.booking_type];
  const assetName =
    booking.asset_detail?.product_item?.identification ??
    booking.asset_detail?.product_item?.product?.item_name;

  return assetName
    ? `${assetName} · ${identifier} (${booking.code})`
    : `${identifier} · ${booking.code}`;
}

/**
 * The booking's period on its event, in react-big-calendar's 12-hour times ("1:00 PM – 3:00 PM"),
 * with the days when it spans more than one.
 */
export function eventPeriod(booking: AssetBooking) {
  const start = dayjs(booking.start_at);
  const end = dayjs(booking.end_at);

  return start.isSame(end, 'day')
    ? `${start.format('h:mm A')} – ${end.format('h:mm A')}`
    : `${start.format('DD MMM h:mm A')} – ${end.format('DD MMM h:mm A')}`;
}

// ---------- Calendar events ----------

export type BookingEvent = ICalendarEventBase & { booking: AssetBooking };

// The library takes an event from 00:00 to 00:00 for an all-day event (week and day views would
// move it to a header row) and draws an event ending at 00:00 on that day as well, where
// react-big-calendar ends it the day before. Ending it a millisecond before midnight shows the
// same days as web. Only the drawing changes: titles, times and the detail read the booking.
const drawnEnd = (start: Dayjs, end: Dayjs) => {
  if (end.hour() !== 0 || end.minute() !== 0) return end;
  const beforeMidnight = end.startOf('day').subtract(1, 'millisecond');
  return beforeMidnight.isAfter(start) ? beforeMidnight : end;
};

/**
 * Web's events (the bookings mapped for the calendar). A booking whose dates do not parse is left
 * out: the library throws while drawing an invalid date.
 */
export function toCalendarEvents(
  bookings: AssetBooking[],
  mode: CalendarMode,
  typeLabels: Record<AssetBookingType, string>
): BookingEvent[] {
  return bookings
    .filter((booking) => dayjs(booking.start_at).isValid() && dayjs(booking.end_at).isValid())
    .map((booking) => {
      const title = bookingTitle(booking, typeLabels);
      const code = booking.asset_detail?.code;
      const start = dayjs(booking.start_at);

      return {
        booking,
        // Deviation: web's week and day views give each asset its own column, titled with the
        // asset's code; the library has one column, so the code leads the title there.
        title: (mode === 'week' || mode === 'day') && code ? `${code} — ${title}` : title,
        start: start.toDate(),
        end: drawnEnd(start, dayjs(booking.end_at)).toDate(),
      };
    });
}

// ---------- Range, navigation and the toolbar label ----------

/**
 * The days the mode shows around the anchor day, as react-big-calendar reports them through
 * onRangeChange: the month's whole weeks, the week (Sunday first, like the dayjs 'en' locale web's
 * localizer uses), the day, or the agenda's 30 days from the anchor.
 */
export function visibleRange(mode: CalendarMode, anchorDay: string) {
  const anchor = dayjs(anchorDay);

  switch (mode) {
    case 'month':
      return {
        from: anchor.startOf('month').startOf('week'),
        to: anchor.endOf('month').endOf('week'),
      };
    case 'week':
      return { from: anchor.startOf('week'), to: anchor.endOf('week') };
    case 'day':
      return { from: anchor, to: anchor };
    case 'schedule':
      return { from: anchor, to: anchor.add(AGENDA_DAYS, 'day') };
  }
}

const STEPS: Record<CalendarMode, [number, ManipulateType]> = {
  month: [1, 'month'],
  week: [1, 'week'],
  day: [1, 'day'],
  schedule: [AGENDA_DAYS, 'day'],
};

/** Web's Back (-1) and Next (1): a month, a week, a day, or the agenda's 30 days. */
export function stepAnchor(mode: CalendarMode, anchorDay: string, direction: 1 | -1) {
  const [amount, unit] = STEPS[mode];
  return dayjs(anchorDay)
    .add(direction * amount, unit)
    .format(DATE_FORMAT);
}

/**
 * react-big-calendar's toolbar label for the mode (its dayjs localizer formats; the agenda's 'L'
 * is MM/DD/YYYY in the English locale web uses).
 */
export function rangeTitle(mode: CalendarMode, anchorDay: string) {
  const { from, to } = visibleRange(mode, anchorDay);

  switch (mode) {
    case 'month':
      return dayjs(anchorDay).format('MMMM YYYY');
    case 'week':
      return `${from.format('MMMM DD')} – ${to.format(from.isSame(to, 'month') ? 'DD' : 'MMMM DD')}`;
    case 'day':
      return from.format('dddd MMM DD');
    case 'schedule':
      return `${from.format('MM/DD/YYYY')} – ${to.format('MM/DD/YYYY')}`;
  }
}

/**
 * Web handleSelectSlot: a selected month day books that whole day (start to the next day's
 * start). Deviation: web's week and day slots are 30 minutes; the library's cells are an hour, so
 * a tapped hour books that hour.
 */
export function slotPeriod(mode: CalendarMode, date: Date) {
  const start = mode === 'month' ? dayjs(date).startOf('day') : dayjs(date).startOf('hour');
  const end = mode === 'month' ? start.add(1, 'day') : start.add(1, 'hour');

  return { start: start.format(DATE_TIME_FORMAT), end: end.format(DATE_TIME_FORMAT) };
}
