// Port of live-repo organizations/profile/subscriptions/Subscriptions.tsx: the signed-in
// organization's active subscriptions and the Add Subscription form. Like web, it reads
// useAuth().authOrganization, so it takes no props.
// OrganizationProfile.tsx renders this default export as the Subscriptions tab; it stays mounted
// after the user leaves the tab.

import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import type { Subscription } from '../../../../api/modules/organizations/subscriptions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import InlineAlert from '../../../../components/common/InlineAlert';
import { PROS_CONTROL_PERMISSIONS } from '../../../../constants/prosControlPermissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import SubscriptionItem from './SubscriptionItem';
import SubscriptionsForm from './SubscriptionsForm';

const t = dictionary.organizationProfile.subscriptions;

export default function SubscriptionsTab() {
  const { authOrganization, checkPermission } = useAuth();
  const { palette } = useAppTheme();
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  // The shared auth type only lists the fields the menu reads; the backend sends web's
  // Subscription shape.
  const activeSubscriptions = (authOrganization?.organization?.active_subscriptions ??
    []) as unknown as Subscription[];

  // Web: checkPermission(PROS_CONTROL_PERMISSIONS.SUBSCRIPTIONS_MANAGE), the user's own
  // (ProsControl) permissions, not the organization's.
  const canAdd = checkPermission(PROS_CONTROL_PERMISSIONS.SUBSCRIPTIONS_MANAGE);

  return (
    <>
      <FlatList
        data={activeSubscriptions}
        keyExtractor={(subscription) => String(subscription.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          canAdd ? (
            <View style={styles.actions}>
              <IconButton
                icon="plus"
                mode="outlined"
                style={{ borderColor: palette.divider }}
                accessibilityLabel={t.buttons.addSubscription}
                onPress={() => setFormOpen(true)}
              />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <InlineAlert severity="warning">{t.messages.noSubscriptions}</InlineAlert>
        }
        // Web SubscriptionItem without the ProsControl parts (isFromProsAfricanSubscriptions
        // is false on the profile): no organization row and no edit / duplicate / delete.
        renderItem={({ item }) => <SubscriptionItem subscription={item} />}
      />

      {formOpen ? (
        <SubscriptionsForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 8, gap: 8, paddingBottom: 32 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
