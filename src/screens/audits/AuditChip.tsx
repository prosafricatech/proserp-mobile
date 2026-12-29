// The audit trail's chips: the MUI Chips of live-repo audits/AuditActionGroupList.tsx (event,
// entry count) and AuditEntryViewer.tsx (event, request, Relation), outlined or filled in a web
// MUI colour (see eventChipColor()). `default` is MUI's grey chip. The labels only inform, so
// they are read as text, not as buttons.

import React from 'react';
import { Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Chip } from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { AuditTone } from './auditHelpers';

type Props = {
  label: string;
  tone: AuditTone;
  variant: 'outlined' | 'filled';
  // Web fontFamily monospace (the entry count, the request id).
  mono?: boolean;
  // The entry viewer's event chip: bold and larger.
  strong?: boolean;
  style?: StyleProp<ViewStyle>;
};

export default function AuditChip({ label, tone, variant, mono, strong, style }: Props) {
  const { palette, isDark } = useAppTheme();
  const filled = variant === 'filled';
  const color = tone === 'default' ? palette.textPrimary : palette[tone];

  // MUI's default chip: filled in action.selected, outlined in grey, its text in text.primary.
  const defaultFill = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)';
  const background = filled ? (tone === 'default' ? defaultFill : color) : 'transparent';
  const border = tone === 'default' ? palette.divider : color;
  const text = filled && tone !== 'default' ? palette.primaryContrast : color;

  return (
    <Chip
      compact={!strong}
      mode={filled ? 'flat' : 'outlined'}
      accessibilityRole="text"
      style={[styles.chip, { backgroundColor: background, borderColor: border }, style]}
      textStyle={[styles.text, mono && styles.mono, strong && styles.strong, { color: text }]}
    >
      {label}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start' },
  text: { fontSize: 12 },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 11 },
  strong: { fontFamily: fonts.bold, fontSize: 16 },
});
