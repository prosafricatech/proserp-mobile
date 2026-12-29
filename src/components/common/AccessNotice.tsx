// Shared page-gate notice: port of live-repo shared/Information/UnsubscribedAccess.tsx and
// UnauthorizedAccess.tsx. A large icon, the message and a "Go to Dashboard" button. The button
// navigates through navigationRef so the notice also works inside a dialog (Paper Portal), where
// there is no navigation context.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import { format } from '../../i18n';
import { navigationRef } from '../../navigation/navigationRef';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

// Each module keeps its own access wording in its dictionary; the caller passes that block.
export type AccessNoticeStrings = {
  // Contains the {modules} placeholder.
  unsubscribed: string;
  unauthorized: string;
  // Without it the notice shows no dashboard button.
  goToDashboard?: string;
};

type Props = {
  kind: 'unsubscribed' | 'unauthorized';
  strings: AccessNoticeStrings;
  // The module name filled into the unsubscribed message.
  modules?: string;
  iconSize?: number;
  // Closes the dialog showing the notice before leaving for the dashboard.
  onNavigate?: () => void;
};

export default function AccessNotice({
  kind,
  strings,
  modules,
  iconSize = 120,
  onNavigate,
}: Props) {
  const { palette } = useAppTheme();
  const message =
    kind === 'unsubscribed'
      ? format(strings.unsubscribed, { modules: modules ?? '' })
      : strings.unauthorized;

  return (
    <View style={[styles.notice, { backgroundColor: palette.background }]}>
      <Icon
        source={kind === 'unsubscribed' ? 'card-account-details-outline' : 'cancel'}
        size={iconSize}
        color={palette.error}
      />
      <Text style={[styles.message, { color: palette.textPrimary }]}>{message}</Text>
      {strings.goToDashboard ? (
        <Button
          mode="contained"
          onPress={() => {
            onNavigate?.();
            if (navigationRef.isReady()) navigationRef.navigate('App', { screen: 'Dashboard' });
          }}
        >
          {strings.goToDashboard}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  message: { fontFamily: fonts.semiBold, fontSize: 18, textAlign: 'center' },
});
