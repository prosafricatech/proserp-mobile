// Port of live-repo src/shared/AnnouncementBanner/AnnouncementBanner.tsx — a date-gated
// announcement card (icon, title, message). It cannot be dismissed: the date range alone decides
// whether it shows, from the start of startDate to the end of endDate.
import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { alpha } from '../../theme/color';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

type Props = {
  /** Stable key; web keeps it for consumers but no longer uses it (nothing is persisted). */
  id: string;
  /** Small glyph/emoji shown in a soft circle to the left of the title. */
  icon?: string;
  /** Bold headline shown next to the icon. */
  title?: string;
  /** Body copy, shown below the title in muted text. */
  message: string;
  /** ISO date (YYYY-MM-DD); the banner shows from the start of this day. */
  startDate: string;
  /** ISO date (YYYY-MM-DD); the banner shows until the end of this day. */
  endDate: string;
};

export default function AnnouncementBanner({ icon, title, message, startDate, endDate }: Props) {
  const { palette } = useAppTheme();

  // Web checks the range in an effect only to avoid an SSR mismatch; mobile checks on render.
  const now = dayjs();
  const inRange =
    now.isAfter(dayjs(startDate).startOf('day')) && now.isBefore(dayjs(endDate).endOf('day'));
  if (!inRange) return null;

  return (
    <Card
      mode="outlined"
      style={[
        styles.card,
        { backgroundColor: 'transparent', borderColor: alpha(palette.primary, 0.35) },
      ]}
    >
      <View style={styles.header}>
        {icon ? (
          <View
            style={[styles.avatar, { backgroundColor: alpha(palette.primary, 0.2) }]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <Text style={styles.icon}>{icon}</Text>
          </View>
        ) : null}
        <View style={styles.body}>
          {title ? (
            <Text
              variant="titleMedium"
              accessibilityRole="header"
              style={[styles.title, { color: palette.textPrimary }]}
            >
              {title}
            </Text>
          ) : null}
          <Text variant="bodyMedium" style={[styles.message, { color: palette.textSecondary }]}>
            {message}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginVertical: 8, borderRadius: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 20, lineHeight: 24 },
  body: { flex: 1 },
  title: { fontFamily: fonts.semiBold },
  message: { fontFamily: fonts.medium },
});
