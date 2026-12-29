import dayjs from 'dayjs';
import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/ScreenState';
import { dictionary, format } from '../../i18n';
import { useIsOnline } from '../../lib/offline/connectivity';
import {
  getOutboxKind,
  outbox,
  useOutboxItems,
  useOutboxSummary,
  type OutboxItem,
  type OutboxStatus,
} from '../../lib/offline/outbox';
import { fonts, type Palette } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

const t = dictionary.offline.pendingSync;

const statusColor = (status: OutboxStatus, palette: Palette) =>
  status === 'rejected'
    ? palette.error
    : status === 'unknown'
      ? palette.warning
      : status === 'sending'
        ? palette.primary
        : palette.textSecondary;

// Records saved on this device that the server does not have yet (Hatua 12; mobile only, web
// has no offline mode). The user can send them now, fix or resend refused ones, or discard them.
// Opened from the header's cloud icon.
export default function PendingSyncScreen() {
  const online = useIsOnline();
  const items = useOutboxItems();
  const { otherAccounts, syncing, total } = useOutboxSummary();
  const [discarding, setDiscarding] = useState<OutboxItem | null>(null);

  return (
    <>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <SyncHeader
            online={online}
            syncing={syncing}
            canSync={online && total > 0 && !syncing}
            otherAccounts={otherAccounts}
          />
        }
        ListEmptyComponent={<EmptyState message={t.empty} />}
        renderItem={({ item }) => <OutboxCard item={item} onDiscard={() => setDiscarding(item)} />}
      />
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
    </>
  );
}

function SyncHeader({
  online,
  syncing,
  canSync,
  otherAccounts,
}: {
  online: boolean;
  syncing: boolean;
  canSync: boolean;
  otherAccounts: number;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.header}>
      <Text style={{ color: online ? palette.textPrimary : palette.warning }}>
        {online ? t.online : t.offline}
      </Text>
      <Button
        mode="contained"
        icon="cloud-upload-outline"
        loading={syncing}
        disabled={!canSync}
        onPress={() => void outbox.syncNow()}
      >
        {t.syncNow}
      </Button>
      {otherAccounts > 0 ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {format(t.otherAccounts, { count: otherAccounts })}
        </Text>
      ) : null}
    </View>
  );
}

function OutboxCard({ item, onDiscard }: { item: OutboxItem; onDiscard: () => void }) {
  const { palette } = useAppTheme();
  const kind = getOutboxKind(item.kind);
  const color = statusColor(item.status, palette);
  const canResend =
    item.status === 'rejected' || (item.status === 'unknown' && !kind?.findOnServer);
  const canFix = item.status === 'rejected' && !!kind?.openEditor;

  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content style={styles.cardContent}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={1}>
            {kind?.label() ?? item.kind}
          </Text>
          <Chip compact textStyle={{ color }} style={{ borderColor: color }} mode="outlined">
            {t.statuses[item.status]}
          </Chip>
        </View>
        <Text style={{ color: palette.textPrimary }}>{item.summary}</Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {format(t.recordedAt, { time: dayjs(item.capturedAt).format('DD MMM YYYY HH:mm') })}
          {item.attempts > 0 ? `  ·  ${format(t.attempts, { count: item.attempts })}` : ''}
        </Text>

        {item.status === 'unknown' ? (
          <Text variant="bodySmall" style={{ color: palette.warning }}>
            {kind?.findOnServer ? t.unknownChecked : t.unknownManual}
          </Text>
        ) : null}
        {item.error ? (
          <View style={styles.errors}>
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
          {canFix ? (
            <Button onPress={() => kind?.openEditor?.(item)}>{t.actions.fix}</Button>
          ) : null}
          {canResend ? (
            <Button onPress={() => void outbox.retry(item.id)}>{t.actions.retry}</Button>
          ) : null}
          <Button textColor={palette.error} onPress={onDiscard}>
            {t.actions.discard}
          </Button>
        </Card.Actions>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12, flexGrow: 1 },
  header: { gap: 12, marginBottom: 4 },
  card: { borderRadius: 12 },
  cardContent: { gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  errors: { gap: 2 },
});
