import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, Switch, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import {
  NEGATIVE_COLOR,
  periodCells,
  periodLabel,
  periodRanges,
  periodsFor,
  subColumns,
  type PeriodCell,
  type PeriodFilters,
  type PeriodNode,
  type PeriodView,
} from './periodColumns';

// Port of the on-screen half of live-repo accounts/reports/periodColumns.jsx (PeriodTableHead,
// PeriodCells) for the phone. Web draws a table whose 9 figure columns (Opening / Current /
// Closing x Debit / Credit / Net) scroll sideways; here each row keeps its name on the first line
// and wraps its figures into a small grid under it, so nothing scrolls sideways:
// - net only + closing only: the single Net figure sits at the end of the name line;
// - closing only: one line of Debit | Credit | Net;
// - net only: one line of Opening | Current | Closing nets;
// - everything: one line per period (Opening, Current, Closing) of Debit | Credit | Net.
// PeriodHead draws the matching column headings once, above the rows.

const SERIAL_WIDTH = 36;
const CAPTION_WIDTH = 64;
const INDENT = 14;

// One line of the figure grid: an optional period caption, then its cells.
type GridLine = { key: string; caption?: string; cells: PeriodCell[] };

const isSingle = ({ netOnly = false, closingOnly = false }: PeriodView) => netOnly && closingOnly;

// Net only (all periods): the three period nets side by side, headed by the periods.
const periodsAcross = ({ netOnly = false, closingOnly = false }: PeriodView) =>
  netOnly && !closingOnly;

const gridLines = (node: PeriodNode, view: PeriodView): GridLine[] => {
  const cells = periodCells(node, view);
  if (periodsAcross(view)) return [{ key: 'nets', cells }];
  return periodsFor(view.closingOnly).map((period) => ({
    key: period,
    caption: view.closingOnly ? undefined : periodLabel(period),
    cells: cells.filter((cell) => cell.period === period),
  }));
};

/**
 * The "Net only" and "Closing only" switches web's period reports (Balance Sheet, Trial Balance,
 * Debtors / Creditors) show beside their filters. They change the view at once, without a reload.
 */
export function PeriodSwitches({
  netOnly,
  closingOnly,
  onNetOnlyChange,
  onClosingOnlyChange,
}: {
  netOnly: boolean;
  closingOnly: boolean;
  onNetOnlyChange: (value: boolean) => void;
  onClosingOnlyChange: (value: boolean) => void;
}) {
  const { palette } = useAppTheme();
  const labels = dictionary.accounts.reports.common;

  const option = (label: string, value: boolean, onChange: (value: boolean) => void) => (
    <Pressable
      key={label}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={styles.switchOption}
    >
      <Switch value={value} onValueChange={onChange} />
      <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.switches}>
      {option(labels.netOnly, netOnly, onNetOnlyChange)}
      {option(labels.closingOnly, closingOnly, onClosingOnlyChange)}
    </View>
  );
}

/** Web PeriodTableHead: the leading labels, then the period headings with their date ranges. */
export function PeriodHead({
  leadingLabels,
  filters,
  netOnly = false,
  closingOnly = false,
  backgroundColor,
  color,
}: {
  // e.g. [S/N, Ledger Name] or [CATEGORY]; with two labels the first is the S/N column.
  leadingLabels: string[];
  filters?: PeriodFilters | null;
  // Web header colours (organization main colour + contrast text, or transparent / inherit).
  backgroundColor?: string;
  color?: string;
} & PeriodView) {
  const { palette } = useAppTheme();
  const view = { netOnly, closingOnly };
  const ranges = periodRanges(filters);
  const text = color ?? palette.textPrimary;
  const caption = [styles.caption, { color: color ?? palette.textSecondary }];
  const [serialLabel, nameLabel] =
    leadingLabels.length > 1 ? leadingLabels : [undefined, leadingLabels[0]];

  const headingCell = (key: string, title: string | undefined, range?: string) => (
    <View key={key} style={styles.cell}>
      {title ? (
        <Text style={[styles.headText, styles.right, { color: text }]} numberOfLines={1}>
          {title}
        </Text>
      ) : null}
      {range ? <Text style={[caption, styles.right]}>{range}</Text> : null}
    </View>
  );

  return (
    <View
      style={[
        styles.head,
        { borderColor: palette.divider, backgroundColor: backgroundColor ?? 'transparent' },
      ]}
    >
      <View style={styles.line}>
        {serialLabel ? (
          <Text style={[styles.headText, styles.serial, { color: text }]}>{serialLabel}</Text>
        ) : null}
        <Text style={[styles.headText, styles.name, { color: text }]}>{nameLabel}</Text>
        {/* Closing-only: the "as at" date alone heads the column. */}
        {isSingle(view) ? (
          <Text style={[caption, styles.right, styles.single]}>{ranges.closing}</Text>
        ) : null}
      </View>

      {!isSingle(view) && closingOnly ? (
        <Text style={[caption, styles.right, styles.headCaption]}>{ranges.closing}</Text>
      ) : null}

      {/* Every period shown with Debit / Credit / Net: say which dates each period covers. */}
      {!netOnly && !closingOnly
        ? periodsFor().map((period) => (
            <Text key={period} style={[caption, styles.headCaption]}>
              {`${periodLabel(period)}: ${ranges[period]}`}
            </Text>
          ))
        : null}

      {!isSingle(view) ? (
        <View style={[styles.line, styles.gridHead]}>
          {!netOnly && !closingOnly ? <View style={styles.periodCaption} /> : null}
          {periodsAcross(view)
            ? periodsFor().map((period) => headingCell(period, periodLabel(period), ranges[period]))
            : subColumns(netOnly).map(({ key, label }) => headingCell(key, label))}
        </View>
      ) : null}
    </View>
  );
}

/** Web PeriodCells for one row, with the row's leading cells (S/N, indented name). */
export function PeriodRow({
  node,
  label,
  serial,
  level = 0,
  expanded,
  onPress,
  onPressFigures,
  figuresHint,
  nameBold = false,
  figuresBold = false,
  backgroundColor,
  color,
  netOnly = false,
  closingOnly = false,
  style,
}: {
  node: PeriodNode;
  label: string;
  // The S/N cell of a flat list.
  serial?: string | number;
  // Tree level: indents the name.
  level?: number;
  // Shows an expand arrow (right when closed, down when open); omit for rows that don't expand.
  expanded?: boolean;
  // The row tap (web row onClick, e.g. expand / collapse).
  onPress?: () => void;
  // A tap on the figures (web cell onClick, e.g. open a ledger's document).
  onPressFigures?: () => void;
  figuresHint?: string;
  nameBold?: boolean;
  figuresBold?: boolean;
  backgroundColor?: string;
  // Rows that set their own text colour sit on a coloured background (totals, the root row):
  // their negative nets are not painted red.
  color?: string;
  style?: StyleProp<ViewStyle>;
} & PeriodView) {
  const { palette } = useAppTheme();
  const view = { netOnly, closingOnly };
  const text = color ?? palette.textPrimary;

  const figure = (cell: PeriodCell, extraStyle?: object) => (
    <Text
      key={`${cell.period}-${cell.column}`}
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[
        styles.figure,
        styles.right,
        {
          color: cell.negative && !color ? NEGATIVE_COLOR : text,
          fontFamily: figuresBold ? fonts.bold : fonts.regular,
        },
        extraStyle,
      ]}
    >
      {cell.value}
    </Text>
  );

  const figures = isSingle(view) ? (
    figure(periodCells(node, view)[0], styles.single)
  ) : (
    <View style={styles.grid}>
      {gridLines(node, view).map((line) => (
        <View key={line.key} style={styles.line}>
          {line.caption ? (
            <Text
              style={[
                styles.caption,
                styles.periodCaption,
                { color: color ?? palette.textSecondary },
              ]}
            >
              {line.caption}
            </Text>
          ) : null}
          {line.cells.map((cell) => (
            <View key={`${cell.period}-${cell.column}`} style={styles.cell}>
              {figure(cell)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );

  const pressableFigures = onPressFigures ? (
    <Pressable
      onPress={onPressFigures}
      accessibilityRole="button"
      accessibilityHint={figuresHint}
      style={({ pressed }) => (pressed ? styles.pressed : null)}
    >
      {figures}
    </Pressable>
  ) : (
    figures
  );

  return (
    <View
      style={[
        styles.row,
        { borderColor: palette.divider, backgroundColor: backgroundColor ?? 'transparent' },
        style,
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        style={styles.line}
      >
        {serial !== undefined ? (
          <Text style={[styles.serial, { color: text }]}>{String(serial)}</Text>
        ) : null}
        <View style={[styles.nameWrap, { paddingLeft: level * INDENT }]}>
          {expanded !== undefined ? (
            <Icon source={expanded ? 'chevron-down' : 'chevron-right'} size={20} color={text} />
          ) : null}
          <Text
            style={[
              styles.name,
              { color: text, fontFamily: nameBold ? fonts.bold : fonts.regular },
            ]}
          >
            {label}
          </Text>
        </View>
        {isSingle(view) ? pressableFigures : null}
      </Pressable>
      {!isSingle(view) ? pressableFigures : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 2, gap: 2 },
  headText: { fontFamily: fonts.bold, fontSize: 13 },
  headCaption: { marginTop: 2 },
  gridHead: { marginTop: 4 },
  caption: { fontSize: 11 },
  row: { paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  serial: { width: SERIAL_WIDTH },
  nameWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, fontSize: 14 },
  single: { maxWidth: '50%', minWidth: 96 },
  grid: { marginTop: 4, gap: 2 },
  periodCaption: { width: CAPTION_WIDTH },
  cell: { flex: 1, minWidth: 0 },
  figure: { fontSize: 12 },
  right: { textAlign: 'right' },
  pressed: { opacity: 0.6 },
  switches: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  switchOption: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  switchLabel: { fontSize: 14 },
});
