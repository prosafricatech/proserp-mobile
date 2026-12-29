// Port of live-repo sms/SmsMessageListItem.tsx (a row of the Messages tab): the recipient, the
// message, when it was sent, its SMS segments, and its status (or its error).

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { SmsMessage } from '../../api/modules/sms/types';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import SmsChip from './SmsChip';
import { messageStatusTone, smsDateTime, statusLabel } from './smsFormat';

const t = dictionary.admin.sms.messageRow;

export default function SmsMessageListItem({ message }: { message: SmsMessage }) {
  const { palette } = useAppTheme();
  // Web shows the message on one line and the whole of it in a hover tooltip; mobile shows the
  // whole message when the row is tapped.
  const [expanded, setExpanded] = useState(false);

  return (
    <Pressable
      onPress={() => setExpanded((current) => !current)}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
    >
      <View style={styles.row}>
        <Text style={[styles.to, { color: palette.textPrimary }]}>{message.to}</Text>
        <View style={styles.status}>
          <SmsChip
            label={message.error || statusLabel(message.status)}
            tone={messageStatusTone(message.status)}
          />
        </View>
      </View>
      <Text
        numberOfLines={expanded ? undefined : 1}
        style={[styles.body, { color: palette.textSecondary }]}
      >
        {message.body}
      </Text>
      <View style={styles.row}>
        <Text style={[styles.meta, { color: palette.textSecondary }]}>
          {smsDateTime(message.created_at)}
        </Text>
        <Text style={[styles.meta, { color: palette.textPrimary }]}>
          {format(t.segments, { count: message.segments })}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  to: { fontFamily: fonts.semiBold, fontSize: 14, flexShrink: 1 },
  status: { flexShrink: 1, alignItems: 'flex-end', maxWidth: '60%' },
  body: { fontSize: 14 },
  meta: { fontSize: 13, flexShrink: 1 },
});
