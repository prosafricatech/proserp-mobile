// Mobile stand-in for the outlined MUI Cards of Cash Reconciliation and Shift Summary: a title
// (with web's icon and its "(Amounts in …)" caption), a divider and the content.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Icon, Text } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  title: string;
  icon?: string;
  iconColor?: string;
  /** A small note after the title, e.g. the currency. */
  caption?: string;
  /** Web centres the reconciliation card titles. */
  centered?: boolean;
  children: React.ReactNode;
};

export default function SectionCard({
  title,
  icon,
  iconColor,
  caption,
  centered,
  children,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={[styles.titleRow, centered ? styles.centered : null]}>
        {icon ? <Icon source={icon} size={20} color={iconColor ?? palette.primary} /> : null}
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        {caption ? (
          <Text style={[styles.caption, { color: palette.textSecondary }]}>{caption}</Text>
        ) : null}
      </View>
      <Divider />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  centered: { justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 15 },
  caption: { fontSize: 12 },
});
