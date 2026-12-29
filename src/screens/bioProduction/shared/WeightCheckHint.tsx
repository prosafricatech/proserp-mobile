// Port of live-repo bioProduction/batches/dialogs/WeightCheckHint.tsx: an information icon
// beside the weight on the weighing forms. Tap it to see, for the weight typed, what the batch's
// feed projection for the next 30 days would be with and without it, and what is worth a second
// look: a weight past the stage's target, far from the plan, lower than the last weighing, no
// weight gain, an FCR outside what a species does, and whether there is yet a second weighing to
// measure the real growth. The icon turns to a warning when something needs a look. Nothing is
// saved by looking. Web opens a popover; mobile opens a dialog.

import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Button, Dialog, Icon, IconButton, Portal, Text } from 'react-native-paper';
import { batchesApi } from '../../../api/modules/bioProduction/batches/services';
import type { WeightCheckFlag } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import { animalText } from './animalText';
import { isUnavailableOffline } from './bioReferenceQueries';
import { fromGrams } from './weightUnit';

const text = dictionary.bioProduction.batches.dialogs.weight.check;

const num = (value: number | null | undefined, digits = 1) =>
  value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });

/** Waits for typing to settle before the value is used to ask the server. */
function useSettled<T>(value: T, ms = 500) {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);

  return settled;
}

export type WeightCheckHintProps = {
  batchId: number;
  animalsLabel?: string | null;
  weightUnit?: string | null;
  /** In grams. */
  weight: number | null;
  date: string;
  sampleSize?: number | null;
  /** A weighing already saved, to see what it did. */
  sampleId?: number | null;
  /** Asks the server only once the icon has been opened, for a long list of them. */
  lazy?: boolean;
  /** How many warnings the weighing is already known to carry, to mark the icon before it is opened. */
  warnings?: number;
};

export default function WeightCheckHint({
  batchId,
  animalsLabel,
  weightUnit,
  weight,
  date,
  sampleSize,
  sampleId,
  lazy = false,
  warnings: known,
}: WeightCheckHintProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const grams = useSettled(weight && weight > 0 ? weight : null);
  const when = useSettled(date);
  const size = useSettled(sampleSize ?? null);

  const checkQuery = useQuery({
    queryKey: bioKeys.batches.weightCheck(organizationId, {
      batchId,
      grams,
      date: when,
      sampleSize: size,
      sampleId: sampleId ?? null,
    }),
    queryFn: () =>
      batchesApi.weightCheck({
        id: batchId,
        average_weight_g: Number(grams),
        sample_date: when || undefined,
        sample_size: size || undefined,
        sample_id: sampleId || undefined,
      }),
    enabled: !!grams && (!lazy || opened),
    retry: false,
    placeholderData: (previous) => previous,
  });
  const check = grams ? checkQuery.data?.analysis : undefined;
  const warnings = check?.available ? check.warnings : (known ?? 0);

  const g = (value: number | null | undefined) =>
    value == null
      ? '—'
      : `${num(fromGrams(value, weightUnit), 3)} ${weightUnit === 'kg' ? 'kg' : 'g'}`;

  const say = (flag: WeightCheckFlag) =>
    format(
      animalText(text.flags[flag.code as keyof typeof text.flags] ?? flag.code, animalsLabel),
      {
        stage: check?.stage ?? '',
        weight: g(flag.weight_g),
        target: g(flag.target_g),
        expected: g(flag.expected_g),
        deviation: num(Math.abs(flag.deviation_pct ?? 0), 0),
        last: g(flag.last_g),
        date: flag.last_date ?? '',
        fcr: num(flag.fcr, 2),
        low: num(flag.low, 1),
        high: num(flag.high, 1),
        n: num(flag.sample_size, 0),
        min: num(flag.minimum, 0),
        days: num(flag.days, 0),
        from: flag.from ?? '',
        window: num(flag.window, 0),
        before: num(flag.before_kg, 0),
        after: num(flag.after_kg, 0),
      }
    );

  const status = () => {
    if (!grams) return text.typeWeight;
    if (!check && isUnavailableOffline(checkQuery)) return dictionary.offline.status.offline;
    if (!check) return checkQuery.isFetching ? text.checking : text.failed;
    if (!check.available) return text.unavailable;
    return null;
  };
  const message = status();

  const rows = check?.available
    ? [
        [text.weightNow, g(check.before.weight_now_g), g(check.after.weight_now_g)],
        [text.feed, `${num(check.before.feed_kg, 0)} kg`, `${num(check.after.feed_kg, 0)} kg`],
        [text.gain, `${num(check.before.gain_kg, 0)} kg`, `${num(check.after.gain_kg, 0)} kg`],
        [text.fcr, num(check.before.fcr, 2), num(check.after.fcr, 2)],
        [text.basis, text.growth[check.before.growth], text.growth[check.after.growth]],
      ]
    : [];
  const flags = check?.available
    ? [...check.flags].sort((a, b) =>
        a.severity === b.severity ? 0 : a.severity === 'warning' ? -1 : 1
      )
    : [];

  return (
    <>
      <View>
        <IconButton
          icon={warnings > 0 ? 'alert-outline' : 'information-outline'}
          iconColor={warnings > 0 ? palette.warning : palette.info}
          size={20}
          style={styles.button}
          accessibilityLabel={text.title}
          onPress={() => {
            setOpened(true);
            setOpen(true);
          }}
        />
        <Badge
          visible={warnings > 0}
          size={8}
          style={[styles.dot, { backgroundColor: palette.warning }]}
        />
      </View>

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)} style={styles.dialog}>
          <Dialog.Title style={styles.title}>{text.title}</Dialog.Title>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView contentContainerStyle={styles.content}>
              {message ? (
                <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                  {message}
                </Text>
              ) : null}

              {check?.available ? (
                <>
                  <View style={[styles.row, styles.head, { borderBottomColor: palette.divider }]}>
                    <View style={styles.labelHead} />
                    <Text style={[styles.cell, styles.headText, { color: palette.textSecondary }]}>
                      {text.without}
                    </Text>
                    <Text style={[styles.cell, styles.headText, { color: palette.textSecondary }]}>
                      {text.with}
                    </Text>
                  </View>
                  {rows.map(([label, before, after]) => (
                    <View
                      key={label}
                      style={[styles.row, { borderBottomColor: palette.divider }]}
                      accessible
                      accessibilityLabel={`${label}: ${text.without} ${before}, ${text.with} ${after}`}
                    >
                      <Text style={[styles.labelCell, { color: palette.textPrimary }]}>
                        {label}
                      </Text>
                      <Text style={[styles.cell, { color: palette.textPrimary }]}>{before}</Text>
                      <Text style={[styles.cell, { color: palette.textPrimary }]}>{after}</Text>
                    </View>
                  ))}

                  {check.stage ? (
                    <Text
                      variant="bodySmall"
                      style={[styles.stage, { color: palette.textSecondary }]}
                    >
                      {format(text.stageLine, {
                        stage: check.stage,
                        target: g(check.target_weight_g),
                        expected: g(check.expected_weight_g),
                      })}
                    </Text>
                  ) : null}

                  {flags.map((flag, index) => (
                    <View key={`${flag.code}-${index}`} style={styles.flag}>
                      <Icon
                        source={
                          flag.severity === 'warning' ? 'alert-outline' : 'information-outline'
                        }
                        size={18}
                        color={flag.severity === 'warning' ? palette.warning : palette.info}
                      />
                      <Text
                        variant="bodyMedium"
                        style={[styles.flagText, { color: palette.textPrimary }]}
                      >
                        {say(flag)}
                      </Text>
                    </View>
                  ))}
                </>
              ) : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>{dictionary.tooltips.close}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  // 44pt touch target around a small icon.
  button: { margin: 0, width: 44, height: 44 },
  dot: { position: 'absolute', top: 8, right: 8 },
  dialog: { maxHeight: '85%' },
  title: { fontFamily: fonts.semiBold, fontSize: 16 },
  scrollArea: { paddingHorizontal: 0 },
  content: { paddingHorizontal: 24, paddingVertical: 12, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  head: { paddingTop: 0 },
  headText: { fontFamily: fonts.semiBold, fontSize: 12 },
  labelHead: { flex: 1.4 },
  labelCell: { flex: 1.4, fontSize: 13 },
  cell: { flex: 1, textAlign: 'right', fontSize: 13 },
  stage: { marginTop: 4 },
  flag: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  flagText: { flex: 1 },
});
