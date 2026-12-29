// Mobile only (Hatua 12; web has no offline mode): above the server's records of a list that may
// keep records on the device (measurement, activity and weight-sample rounds), the records of
// this farm saved here and not yet on the server. Each shows what it holds, when it was taken,
// where it stands (waiting, sending, refused, not confirmed) and, once refused, the server's
// reasons with "Fix" (opens the form with what was saved) and "Discard". The pending-sync screen
// lists every kept record; the link opens it.

import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../i18n';
import {
  getOutboxKind,
  outbox,
  type OutboxItem,
  type OutboxStatus,
} from '../../../lib/offline/outbox';
import { navigationRef } from '../../../navigation/navigationRef';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isFixable } from './roundSaves';

const text = dictionary.bioProduction.rounds;
const t = dictionary.offline.pendingSync;

/** The pending-sync screen's colours for each state. */
const statusColor = (status: OutboxStatus, palette: Palette) =>
  status === 'rejected'
    ? palette.error
    : status === 'unknown'
      ? palette.warning
      : status === 'sending'
        ? palette.primary
        : palette.textSecondary;

type Props = {
  /** This list's kept records for the farm (useOutboxItems with the kind and farm). */
  items: OutboxItem[];
  onFix: (item: OutboxItem) => void;
};

export default function KeptRecords({ items, onFix }: Props) {
  const { palette } = useAppTheme();
  const [discarding, setDiscarding] = useState<OutboxItem | null>(null);

  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {format(text.outbox.keptTitle, { count: items.length })}
        </Text>
        <Button
          compact
          onPress={() => {
            if (navigationRef.isReady()) navigationRef.navigate('App', { screen: 'PendingSync' });
          }}
        >
          {text.outbox.pendingSync}
        </Button>
      </View>

      <ScrollView style={styles.scroll} nestedScrollEnabled contentContainerStyle={styles.cards}>
        {items.map((item) => {
          const color = statusColor(item.status, palette);
          const kind = getOutboxKind(item.kind);

          return (
            <Card key={item.id} mode="outlined" style={{ backgroundColor: palette.paper }}>
              <Card.Content style={styles.content}>
                <View style={styles.statusRow}>
                  <Text variant="bodySmall" style={[styles.flex, { color: palette.textSecondary }]}>
                    {format(t.recordedAt, {
                      time: dayjs(item.capturedAt).format('DD MMM YYYY HH:mm'),
                    })}
                  </Text>
                  <Chip
                    compact
                    mode="outlined"
                    style={[styles.chip, { borderColor: color }]}
                    textStyle={{ color }}
                  >
                    {t.statuses[item.status]}
                  </Chip>
                </View>
                <Text style={{ color: palette.textPrimary }}>{item.summary}</Text>

                {item.status === 'unknown' ? (
                  <Text variant="bodySmall" style={{ color: palette.warning }}>
                    {kind?.findOnServer ? t.unknownChecked : t.unknownManual}
                  </Text>
                ) : null}
                {item.status === 'rejected' && item.error ? (
                  <View>
                    <Text variant="bodySmall" style={{ color }}>
                      {item.error.message}
                    </Text>
                    {item.error.rowErrors?.map((row, index) => (
                      <Text key={index} variant="bodySmall" style={{ color }}>
                        {`• ${row.message}`}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </Card.Content>

              {item.status !== 'sending' ? (
                <Card.Actions>
                  {isFixable(item) ? (
                    <Button onPress={() => onFix(item)}>{t.actions.fix}</Button>
                  ) : null}
                  <Button textColor={palette.error} onPress={() => setDiscarding(item)}>
                    {t.actions.discard}
                  </Button>
                </Card.Actions>
              ) : null}
            </Card>
          );
        })}
      </ScrollView>

      <ConfirmDialog
        visible={!!discarding}
        title={t.discardTitle}
        message={t.discardBody}
        confirmLabel={t.actions.discard}
        onCancel={() => setDiscarding(null)}
        onConfirm={() => {
          if (discarding) void outbox.discard(discarding.id);
          setDiscarding(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 6 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, fontFamily: fonts.semiBold },
  scroll: { maxHeight: 280 },
  cards: { gap: 8 },
  content: { gap: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  chip: { backgroundColor: 'transparent' },
});
