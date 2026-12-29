import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Card, Text } from 'react-native-paper';
import type { SettingsModule } from '../../../api/modules/moduleSettings/services';
import { useAuth } from '../../../auth/AuthProvider';
import ModuleSettings from '../../../components/settings/ModuleSettings';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const x = dictionary.posExtra.masters.posSettings;

// Web assumes the POS module has id 3.
const POS_MODULE_ID = 3;

// Port of live-repo pos/posSettings/PoSSettings.tsx (route PosSettings): the POS module's
// settings from the organization's active subscriptions.
export function PoSSettings() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const subscriptions = authOrganization?.organization.active_subscriptions ?? [];

  const modules = subscriptions.flatMap((subscription) => subscription.modules ?? []);
  const posModule = modules.find((module) => Number(module.id) === POS_MODULE_ID);

  if (!posModule) {
    return (
      <View style={[styles.screen, { backgroundColor: palette.background }]}>
        <Text style={[styles.error, { color: palette.error }]}>{x.moduleNotFound}</Text>
      </View>
    );
  }

  return (
    <KeyboardAwareScrollView
      bottomOffset={24}
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: palette.textPrimary }]}>
        {format(x.title, { name: posModule.name })}
      </Text>
      <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
        <Card.Content>
          <ModuleSettings module={[posModule as unknown as SettingsModule]} />
        </Card.Content>
      </Card>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  error: { fontFamily: fonts.semiBold, fontSize: 18 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.semiBold, fontSize: 22 },
});
