// Port of the small building blocks of live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: the card header (icon + title), StatItem, the "% …" progress rows and the
// divided label / amount rows of the creditors, debtors and inventory cards.
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Icon, ProgressBar, Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { Card } from '../../../../dashboard/ui';

// MUI LinearProgress clamps its value to 0–100; Paper's ProgressBar takes 0–1.
export const toProgress = (percent: number) =>
  Math.min(Math.max(Number(percent) || 0, 0), 100) / 100;

// Web Card + CardContent with an icon and an h6 title.
export function DashboardCard({
  icon,
  title,
  action,
  children,
}: {
  icon?: string;
  title: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <Card
      title={
        <View style={styles.titleRow}>
          {icon ? <Icon source={icon} size={22} color={palette.primary} /> : null}
          {typeof title === 'string' ? (
            <Text accessibilityRole="header" style={[styles.title, { color: palette.textPrimary }]}>
              {title}
            </Text>
          ) : (
            title
          )}
        </View>
      }
      action={action}
    >
      {children}
    </Card>
  );
}

// Web's Skeleton placeholders while the figures load.
export function CardLoading() {
  return <ActivityIndicator style={styles.loading} />;
}

// Web StatItem: a caption and a large value. With onPress (the Committed figure) the value
// gets web's eye icon and opens its drill-down.
export function StatItem({
  label,
  value,
  valueColor,
  onPress,
  accessibilityHint,
}: {
  label: string;
  value: string;
  valueColor?: string;
  onPress?: () => void;
  accessibilityHint?: string;
}) {
  const { palette } = useAppTheme();

  const valueRow = (pressed: boolean) => (
    <View style={styles.statValueRow}>
      {onPress ? (
        <Icon
          source="eye-outline"
          size={18}
          color={pressed ? palette.primary : palette.textSecondary}
        />
      ) : null}
      <Text
        style={[
          styles.statValue,
          { color: pressed ? palette.primary : (valueColor ?? palette.textPrimary) },
        ]}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.stat}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value}`}
          accessibilityHint={accessibilityHint}
          hitSlop={8}
          style={styles.statPressable}
        >
          {({ pressed }) => valueRow(pressed)}
        </Pressable>
      ) : (
        valueRow(false)
      )}
    </View>
  );
}

// Web's "% Progress Revenue" / "% Spent" rows: the label and percentage, then the bar.
export function PercentBar({ label, percent }: { label: string; percent: number }) {
  const { palette } = useAppTheme();
  const shown = `${(Number(percent) || 0).toFixed(2)}%`;

  return (
    <View style={styles.percent}>
      <View style={styles.spread}>
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{shown}</Text>
      </View>
      <ProgressBar
        progress={toProgress(percent)}
        color={palette.primary}
        style={styles.bar}
        accessibilityLabel={`${label} ${shown}`}
      />
    </View>
  );
}

// One divided row of a card list: a label on the left, an amount on the right.
export function AmountRow({
  label,
  amount,
  bold = false,
  indent = 0,
  amountColor,
}: {
  label: string;
  amount: string;
  bold?: boolean;
  indent?: number;
  amountColor?: string;
}) {
  const { palette } = useAppTheme();
  const fontFamily = bold ? fonts.bold : fonts.regular;

  return (
    <View style={[styles.row, { borderTopColor: palette.divider }]}>
      <Text
        style={[styles.rowLabel, { color: palette.textPrimary, fontFamily, paddingLeft: indent }]}
      >
        {label}
      </Text>
      <Text style={[styles.rowAmount, { color: amountColor ?? palette.textPrimary, fontFamily }]}>
        {amount}
      </Text>
    </View>
  );
}

// The card footer "Total | amount". The amount opens the summary document when onPress is set
// (web "Click For More details").
export function TotalRow({
  label,
  amount,
  onPress,
}: {
  label: string;
  amount: string;
  onPress?: () => void;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.row, styles.totalRow, { borderTopColor: palette.divider }]}>
      <Text style={[styles.rowLabel, styles.bold, { color: palette.textPrimary }]}>{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityHint={onPress ? dictionary.tooltips.clickForMoreDetails : undefined}
        hitSlop={8}
        style={({ pressed }) => (pressed ? styles.pressed : null)}
      >
        <Text style={[styles.rowAmount, styles.bold, { color: palette.textPrimary }]}>
          {amount}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 17, flexShrink: 1 },
  loading: { paddingVertical: 32 },
  stat: { marginBottom: 14 },
  caption: { fontSize: 13 },
  statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  statValue: { fontFamily: fonts.semiBold, fontSize: 20 },
  statPressable: { alignSelf: 'flex-start' },
  percent: { marginBottom: 16 },
  spread: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  bar: { height: 8, borderRadius: 5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  totalRow: { paddingTop: 12 },
  rowLabel: { flex: 1 },
  rowAmount: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  pressed: { opacity: 0.6 },
});
