// Port of the <Calendar> of live-repo assetBookings/AssetBookingCalendar.tsx: the bookings in their
// status colours for the month, week, day and agenda views, a tapped booking (onSelectEvent), a
// tapped empty slot (onSelectSlot) and react-big-calendar's drill-downs (a day's number and its
// "+N more" open that day). Drawn with react-native-big-calendar (the user's choice, 2026-12-24;
// its 'schedule' mode is web's agenda); the light colours follow react-big-calendar's stylesheet
// and the dark ones web's asset-booking-calendar-dark.css.

import dayjs from 'dayjs';
import React, { useCallback, useMemo } from 'react';
import { StyleSheet, TouchableOpacity, View, type TextStyle, type ViewStyle } from 'react-native';
import {
  Calendar,
  isToday,
  type CalendarTouchableOpacityProps,
  type PartialTheme,
} from 'react-native-big-calendar';
import { Text } from 'react-native-paper';
import type { AssetBooking } from '../../api/modules/assetBookings/types';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  DATE_FORMAT,
  eventPeriod,
  readableTextOn,
  statusBackground,
  toCalendarEvents,
  type BookingEvent,
  type CalendarMode,
} from './bookingCalendarModel';

const t = dictionary.assetBookings.bookings;

/** Each hour row of the week and day views (the library's own height on a phone). */
const HOUR_ROW_HEIGHT = 50;
/** The month view's weekday row: 1 border + 2 padding + 30. */
const MONTH_HEADER_HEIGHT = 33;
/** A month cell: 2 + 2 padding and its day number (the theme's 16 high `sm` line). */
const MONTH_CELL_CHROME = 20;
/** A booking in a month cell: its 18 high row and the 2 above it. */
const MONTH_EVENT_SLOT = 20;
/** The "+N more" line under a month cell's bookings: 2 above its 15 high line. */
const MONTH_MORE_LABEL = 17;

// The library is given a height for its body; these make the whole calendar fill `height`.
// Month: the weekday row sits above the body. Week and day: the body scrolls in its height less
// three hour rows, under a header one hour row (and 2) high.
const calendarHeight = (mode: CalendarMode, height: number) => {
  if (mode === 'month') return height - MONTH_HEADER_HEIGHT;
  if (mode === 'week' || mode === 'day') return height + 2 * HOUR_ROW_HEIGHT - 2;
  return height;
};

// How many bookings fit in a month cell above its "+N more", for the month's number of weeks.
const monthVisibleEvents = (anchorDay: string, height: number) => {
  const firstDay = dayjs(anchorDay).startOf('month');
  const weeks = Math.ceil((firstDay.day() + firstDay.daysInMonth()) / 7);
  const rowHeight = (height - MONTH_HEADER_HEIGHT - 1) / weeks;
  return Math.max(
    1,
    Math.floor((rowHeight - MONTH_CELL_CHROME - MONTH_MORE_LABEL) / MONTH_EVENT_SLOT)
  );
};

// The booking cell's box for each view (the library adds its position, shadow and radius).
const EVENT_BOX: Record<CalendarMode, ViewStyle> = {
  month: { minHeight: 18, paddingVertical: 2, paddingHorizontal: 3 },
  week: { paddingVertical: 2, paddingHorizontal: 3 },
  day: { paddingVertical: 2, paddingHorizontal: 4 },
  // The agenda list sets a 50 high cell; a booking there grows with its title instead.
  schedule: {
    height: 'auto',
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
};

// The booking's title and times in each view.
const EVENT_TEXT: Record<CalendarMode, { title: TextStyle; period: TextStyle }> = {
  month: {
    title: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14 },
    period: {},
  },
  week: {
    title: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
    period: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 13 },
  },
  day: {
    title: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
    period: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 14 },
  },
  schedule: {
    title: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
    period: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  },
};

type Props = {
  mode: CalendarMode;
  /** The day the calendar shows (YYYY-MM-DD). */
  anchorDay: string;
  bookings: AssetBooking[];
  /** The height the whole calendar fills. */
  height: number;
  /** Web onSelectEvent: the booking's detail. */
  onPressBooking: (booking: AssetBooking) => void;
  /** Web onSelectSlot; left out without the create permission (web returns at once). */
  onPressSlot?: (date: Date) => void;
  /** react-big-calendar's drill-down: a day's number or its "+N more" opens that day. */
  onDrillDown: (day: string) => void;
  /** A swipe moved the calendar to this day. */
  onSwipe: (day: string) => void;
};

export default function BookingCalendar({
  mode,
  anchorDay,
  bookings,
  height,
  onPressBooking,
  onPressSlot,
  onDrillDown,
  onSwipe,
}: Props) {
  const { palette, isDark } = useAppTheme();

  // ---------- library inputs (memoized: the calendar re-renders only when they change) ----------

  const events = useMemo(
    () => toCalendarEvents(bookings, mode, t.calendar.event),
    [bookings, mode]
  );

  const date = useMemo(() => dayjs(anchorDay).toDate(), [anchorDay]);

  // Web's dark stylesheet becomes the library theme: line, text and "more" colours.
  const theme = useMemo<PartialTheme>(
    () => ({
      palette: {
        primary: { main: palette.primary, contrastText: palette.primaryContrast },
        nowIndicator: palette.error,
        gray: isDark
          ? {
              100: 'rgba(255, 255, 255, 0.08)',
              200: 'rgba(255, 255, 255, 0.12)',
              300: 'rgba(255, 255, 255, 0.24)',
              500: 'rgba(255, 255, 255, 0.7)',
              800: 'rgba(255, 255, 255, 0.85)',
            }
          : {
              100: '#F1F3F5',
              200: palette.divider,
              300: '#CED4DA',
              500: palette.textSecondary,
              800: palette.textPrimary,
            },
        moreLabel: isDark ? '#90caf9' : '#3174ad',
      },
      // Fixed line heights keep the month cells' sums above exact.
      typography: {
        xs: { fontFamily: fonts.regular, fontSize: 10 },
        sm: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
        xl: { fontFamily: fonts.medium, fontSize: 20 },
        moreLabel: {
          fontFamily: fonts.semiBold,
          fontSize: 11,
          lineHeight: 15,
          fontWeight: 'normal',
        },
      },
    }),
    [isDark, palette]
  );

  // react-big-calendar's .rbc-today and .rbc-off-range-bg (the month's days of other months).
  const calendarCellStyle = useCallback(
    (cellDate?: Date): ViewStyle => {
      if (!cellDate) return {};
      if (isToday(dayjs(cellDate))) {
        return { backgroundColor: isDark ? 'rgba(144, 202, 249, 0.12)' : '#eaf6ff' };
      }
      if (mode === 'month' && !dayjs(cellDate).isSame(anchorDay, 'month')) {
        return { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#e6e6e6' };
      }
      return {};
    },
    [anchorDay, isDark, mode]
  );

  // Web eventPropGetter: the status colour, no border.
  const eventCellStyle = useCallback(
    (event: BookingEvent): ViewStyle => ({
      ...EVENT_BOX[mode],
      backgroundColor: statusBackground(event.booking.status),
      borderColor: 'transparent',
    }),
    [mode]
  );

  // Month cells show the title, like web; the other views add the times.
  const renderEvent = useCallback(
    (event: BookingEvent, { key, ...touchable }: CalendarTouchableOpacityProps) => {
      const { booking } = event;
      const color = readableTextOn(statusBackground(booking.status));
      const period = eventPeriod(booking);
      const status = t.detail.status[booking.status] ?? booking.status;

      return (
        <TouchableOpacity
          key={key}
          {...touchable}
          accessibilityRole="button"
          accessibilityLabel={`${event.title}, ${period}, ${status}`}
        >
          <Text
            numberOfLines={mode === 'month' ? 1 : mode === 'schedule' ? 2 : undefined}
            style={[EVENT_TEXT[mode].title, { color }]}
          >
            {event.title}
          </Text>
          {mode === 'month' ? null : (
            <Text style={[EVENT_TEXT[mode].period, { color }]}>{period}</Text>
          )}
        </TouchableOpacity>
      );
    },
    [mode]
  );

  const handlePressEvent = useCallback(
    (event: BookingEvent) => onPressBooking(event.booking),
    [onPressBooking]
  );

  const handleDrillDown = useCallback(
    (day: Date) => onDrillDown(dayjs(day).format(DATE_FORMAT)),
    [onDrillDown]
  );

  // The library hands the cell's day as a second argument its type leaves out.
  const handlePressMore = useCallback(
    (dayEvents: BookingEvent[], day?: Date) => {
      const target = day ?? dayEvents[0]?.start;
      if (target) onDrillDown(dayjs(target).format(DATE_FORMAT));
    },
    [onDrillDown]
  );

  const handleSwipeEnd = useCallback(
    (day: Date) => onSwipe(dayjs(day).format(DATE_FORMAT)),
    [onSwipe]
  );

  return (
    <View style={[styles.frame, { height }]}>
      <Calendar<BookingEvent>
        events={events}
        mode={mode}
        date={date}
        height={calendarHeight(mode, height)}
        hourRowHeight={HOUR_ROW_HEIGHT}
        theme={theme}
        // 12-hour times, as react-big-calendar's dayjs localizer writes them.
        ampm
        // Every booking is a timed event (bookingCalendarModel ends a midnight end just before it),
        // so the week and day views need no all-day row.
        showAllDayEventCell={false}
        maxVisibleEventCount={monthVisibleEvents(anchorDay, height)}
        eventMinHeightForMonthView={18}
        moreLabel={t.calendarToolbar.showMore}
        calendarCellStyle={calendarCellStyle}
        eventCellStyle={eventCellStyle}
        renderEvent={renderEvent}
        onPressEvent={handlePressEvent}
        onPressCell={onPressSlot}
        onPressDateHeader={handleDrillDown}
        onPressMoreLabel={handlePressMore}
        onSwipeEnd={handleSwipeEnd}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
});
