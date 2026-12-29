// Port of the small pieces live-repo production/reports/OutputReport.tsx and CostReport.tsx define
// inline: SummaryCard (label over a coloured figure), MobileDetailItem (a caption over a value,
// web's phone layout), the +/- MUI Accordions and HelpTooltipText. Web explains its figures in
// hover tooltips; a phone has no hover, so an info button opens the same texts in a dialog.

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Icon, IconButton, Portal, Text } from 'react-native-paper';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.manufacturing.reports;

// ---------- Help ----------

/** One explanation in a help dialog; `label` names the column or figure it is about. */
export type HelpEntry = { label?: string; text: string };

/** Web HelpTooltipText / Tooltip: the explanations of `title`, opened from an info button. */
export function HelpButton({ title, entries }: { title: string; entries: HelpEntry[] }) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="information-outline"
        iconColor={palette.info}
        size={20}
        style={styles.helpButton}
        accessibilityLabel={format(t.about, { name: title })}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <Portal>
          <Dialog visible onDismiss={() => setOpen(false)}>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.ScrollArea style={styles.helpScroll}>
              <ScrollView contentContainerStyle={styles.helpEntries}>
                {entries.map((entry, index) => (
                  <View key={`${entry.label ?? ''}-${index}`} style={styles.helpEntry}>
                    {entry.label ? (
                      <Text style={[styles.helpLabel, { color: palette.textPrimary }]}>
                        {entry.label}
                      </Text>
                    ) : null}
                    <Text style={{ color: palette.textPrimary }}>{entry.text}</Text>
                  </View>
                ))}
              </ScrollView>
            </Dialog.ScrollArea>
            <Dialog.Actions>
              <Button onPress={() => setOpen(false)}>{t.close}</Button>
            </Dialog.Actions>
          </Dialog>
        </Portal>
      ) : null}
    </>
  );
}

// ---------- Cards ----------

/** Web SummaryCard: an outlined card with a label over a large figure in the accent colour. */
export function SummaryCard({
  label,
  value,
  color,
  bold = false,
  help,
}: {
  label: string;
  value: string;
  color: string;
  /** The output report's figures are bold (fontWeight 700); the cost report's are not. */
  bold?: boolean;
  /** The cost report explains each figure (web: a tooltip on the whole card). */
  help?: string;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.cardLabelRow}>
        <Text style={[styles.cardLabel, { color: palette.textSecondary }]}>{label}</Text>
        {help ? <HelpButton title={label} entries={[{ text: help }]} /> : null}
      </View>
      <Text
        style={[styles.cardValue, { color, fontFamily: bold ? fonts.bold : fonts.medium }]}
        selectable
      >
        {value}
      </Text>
    </View>
  );
}

/** An outlined card with a heading (web: a Card with a subtitle1 in the heading colour). */
export function TitledCard({
  title,
  titleColor,
  help,
  children,
}: {
  title: string;
  titleColor: string;
  help?: HelpEntry[];
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.card,
        styles.titledCard,
        { borderColor: palette.divider, backgroundColor: palette.paper },
      ]}
    >
      <View style={styles.cardLabelRow}>
        <Text style={[styles.cardTitle, { color: titleColor }]}>{title}</Text>
        {help ? <HelpButton title={title} entries={help} /> : null}
      </View>
      {children}
    </View>
  );
}

/** Web MobileDetailItem: a caption over a bold value. */
export function DetailItem({
  label,
  value,
  caption,
  align = 'left',
}: {
  label: string;
  value: string;
  /** A third, quieter line (the work center's cost center). */
  caption?: string;
  align?: 'left' | 'right';
}) {
  const { palette } = useAppTheme();
  const textAlign = { textAlign: align } as const;

  return (
    <View style={styles.detail}>
      <Text style={[styles.detailLabel, textAlign, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailValue, textAlign, { color: palette.textPrimary }]}>{value}</Text>
      {caption ? (
        <Text style={[styles.detailLabel, textAlign, { color: palette.textSecondary }]}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

/** DetailItems side by side, sharing the width equally (web Grid size={6} pairs). */
export function DetailRow({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.detailRow}>
      {React.Children.map(children, (child) => (
        <View style={styles.detailCell}>{child}</View>
      ))}
    </View>
  );
}

/**
 * Web's small Chip beside a section title ("3 products"). Plain text in a pill, so a tap goes to
 * the accordion header around it.
 */
export function CountPill({ label }: { label: string }) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.pill, { backgroundColor: palette.background }]}>
      <Text style={[styles.pillText, { color: palette.textPrimary }]}>{label}</Text>
    </View>
  );
}

// ---------- Accordion ----------

/**
 * Web's report Accordions: the +/- box on the left (outlined; the primary colour while open),
 * the summary next to it, and the details under it while open.
 */
export function ReportAccordion({
  expanded,
  onToggle,
  header,
  label,
  aside,
  nested = false,
  children,
}: {
  expanded: boolean;
  onToggle: () => void;
  header: React.ReactNode;
  /** What a screen reader says for the header; it reads the header's texts when left out. */
  label?: string;
  /** Controls beside the header that do not open it (the help button). */
  aside?: React.ReactNode;
  /** The rows inside a section (web `variant='outlined' disableGutters`): no top rule. */
  nested?: boolean;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.accordion,
        nested ? null : styles.accordionTop,
        { borderColor: palette.divider, backgroundColor: palette.paper },
      ]}
    >
      <View style={styles.accordionHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={({ pressed }) => [
            styles.accordionSummary,
            pressed ? { backgroundColor: `${palette.primary}0D` } : null,
          ]}
        >
          <View
            style={[
              styles.expandIcon,
              { borderColor: expanded ? palette.primary : palette.textSecondary },
            ]}
          >
            <Icon
              source={expanded ? 'minus' : 'plus'}
              size={18}
              color={expanded ? palette.primary : palette.textSecondary}
            />
          </View>
          <View style={styles.accordionContent}>{header}</View>
        </Pressable>
        {aside}
      </View>
      {expanded ? <View style={styles.accordionDetails}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 44pt touch target around a small icon.
  helpButton: { margin: 0, width: 44, height: 44 },
  helpScroll: { maxHeight: 420, paddingHorizontal: 0 },
  helpEntries: { paddingHorizontal: 24, paddingVertical: 12, gap: 12 },
  helpEntry: { gap: 2 },
  helpLabel: { fontFamily: fonts.bold },

  card: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  titledCard: { gap: 8 },
  cardLabelRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  cardLabel: { flex: 1, fontSize: 14 },
  cardTitle: { flex: 1, fontFamily: fonts.semiBold, fontSize: 16 },
  cardValue: { fontSize: 22 },

  detail: { gap: 2 },
  detailLabel: { fontSize: 12 },
  detailValue: { fontFamily: fonts.semiBold, fontSize: 14 },
  detailRow: { flexDirection: 'row', gap: 12 },
  detailCell: { flex: 1 },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { fontSize: 12 },

  accordion: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  accordionTop: { borderTopWidth: 2 },
  accordionHeader: { flexDirection: 'row', alignItems: 'center' },
  accordionSummary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  expandIcon: {
    borderWidth: 1,
    borderRadius: 4,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accordionContent: { flex: 1, gap: 8 },
  accordionDetails: { paddingHorizontal: 12, paddingBottom: 14, gap: 12 },
});
