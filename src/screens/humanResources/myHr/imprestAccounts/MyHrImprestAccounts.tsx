import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, Icon, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { myHrImprestAccountsApi } from '../../../../api/modules/humanResources/myHr/imprestAccounts/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import MyHrImprestAccountItemAction from './MyHrImprestAccountItemAction';

const t = dictionary.myHr.imprest;

const formatLabel = (value?: string | null) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '—';

// Port of live-repo imprestAccountsTab/MyHrImprestAccounts.tsx + MyHrImprestAccountsListItem.tsx
// (web shows it as the Profile page's "Imprest Accounts" tab).
export default function MyHrImprestAccounts() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['myHr', authOrganization?.organization?.id, 'imprestAccounts'],
    queryFn: myHrImprestAccountsApi.imprestAccounts,
  });

  if (isLoading) return <ActivityIndicator style={styles.loading} />;

  const message = isError ? getErrorMessage(error) : !data?.length ? t.noAccounts : null;

  return (
    <FlatList
      style={{ backgroundColor: palette.background }}
      data={message ? [] : data}
      keyExtractor={(link) => String(link.id)}
      contentContainerStyle={message ? styles.emptyList : styles.list}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          tintColor={palette.primary}
        />
      }
      ListEmptyComponent={
        <View style={styles.center}>
          <Icon source="wallet-outline" size={50} color={palette.textSecondary} />
          <Text style={[styles.centerText, { color: palette.textPrimary }]}>{message}</Text>
        </View>
      }
      renderItem={({ item: link }) => (
        <View
          style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
        >
          <View style={styles.shrink}>
            <Text
              style={[styles.name, { color: palette.textPrimary }]}
              numberOfLines={1}
              accessibilityLabel={`${t.ledger}: ${link.ledger?.name || '—'}`}
            >
              {link.ledger?.name || '—'}
            </Text>
            <Chip compact mode="outlined" style={styles.chip}>
              {formatLabel(link.type)}
            </Chip>
          </View>
          <MyHrImprestAccountItemAction link={link} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 32 },
  list: { padding: 16 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  center: { alignItems: 'center', gap: 8, padding: 24 },
  centerText: { textAlign: 'center', fontSize: 15 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  shrink: { flex: 1, gap: 6 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
  chip: { alignSelf: 'flex-start' },
});
