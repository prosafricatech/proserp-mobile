import dayjs from 'dayjs';

// Port of live-repo humanResources/leaveTypes/leaveDayCount.ts: calendar days between two
// dates (inclusive), optionally excluding Saturdays and/or Sundays per the leave type.
export const computeLeaveDays = (
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  excludesSaturday: boolean,
  excludesSunday: boolean
): number | null => {
  if (!startDate || !endDate) return null;
  const start = dayjs(startDate).startOf('day');
  const end = dayjs(endDate).startOf('day');
  if (!start.isValid() || !end.isValid() || end.isBefore(start)) return null;
  if (!excludesSaturday && !excludesSunday) return end.diff(start, 'day') + 1;

  let count = 0;
  let cursor = start;
  while (cursor.isBefore(end) || cursor.isSame(end)) {
    const dayOfWeek = cursor.day(); // 0 = Sunday, 6 = Saturday
    const excluded = (dayOfWeek === 0 && excludesSunday) || (dayOfWeek === 6 && excludesSaturday);
    if (!excluded) count++;
    cursor = cursor.add(1, 'day');
  }
  return count;
};
