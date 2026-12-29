// Port of live-repo sms/SmsBalanceCard.tsx: the organization's SMS balance, with a chip when the
// SMS account is inactive or the balance is low.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../api/client';
import { smsApi } from '../../api/modules/sms/services';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import SmsChip from './SmsChip';
import { smsKeys } from './smsQueries';

const t = dictionary.admin.sms.balance;

// Web `(balance ?? 0).toLocaleString()`: a number is grouped, anything else shows as it is.
const balanceText = (balance: unknown) =>
  typeof balance === 'number' ? balance.toLocaleString('en-US') : String(balance ?? 0);

export default function SmsBalanceCard() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // ---------- balance (web ['sms-balance']) ----------
  const balanceQuery = useQuery({
    queryKey: smsKeys.balance(organizationId),
    queryFn: smsApi.balance,
  });
  const data = balanceQuery.data;

  const renderBody = () => {
    if (isUnavailableOffline(balanceQuery)) {
      return (
        <Text style={{ color: palette.textSecondary }}>
          {dictionary.offline.notAvailableOffline}
        </Text>
      );
    }
    if (balanceQuery.isLoading) {
      return <ActivityIndicator style={styles.loading} />;
    }
    // Deviation: when the balance request fails web shows a balance of 0 and "SMS account
    // inactive"; mobile shows the error with a retry.
    if (balanceQuery.isError && !data) {
      return (
        <View style={styles.error}>
          <Text style={[styles.flex, { color: palette.textSecondary }]}>
            {getErrorMessage(balanceQuery.error)}
          </Text>
          <Button compact onPress={() => void balanceQuery.refetch()}>
            {dictionary.shell.retry}
          </Button>
        </View>
      );
    }

    return (
      <View style={styles.row}>
        <View>
          <Text style={{ color: palette.textSecondary }}>{t.label}</Text>
          <Text
            accessibilityLabel={`${t.label}: ${balanceText(data?.balance)}`}
            style={[styles.balance, { color: palette.textPrimary }]}
          >
            {balanceText(data?.balance)}
          </Text>
        </View>
        {!data?.is_active ? <SmsChip label={t.inactive} tone="error" /> : null}
        {data?.is_active && data?.is_low_balance ? (
          <SmsChip label={t.lowBalance} tone="warning" />
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      {renderBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 72,
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  loading: { alignSelf: 'flex-start' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 },
  balance: { fontFamily: fonts.bold, fontSize: 28 },
});
