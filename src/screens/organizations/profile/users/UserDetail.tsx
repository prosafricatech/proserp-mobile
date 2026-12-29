// Port of live-repo organizations/profile/users/UserDetail.tsx: the user's photo and name, then
// email, phone and every role, in a dialog.

import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Dialog, Divider, Icon, IconButton, Portal, Text } from 'react-native-paper';
import type { OrganizationProfileUser } from '../../../../api/modules/organizations/users/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { RoleChips, UserPhoto } from './UserListItem';

const t = dictionary.organizationProfile.users;

export default function UserDetail({
  user,
  onDismiss,
}: {
  user: OrganizationProfileUser;
  onDismiss: () => void;
}) {
  const { palette } = useAppTheme();

  const row = (icon: string, label: string, content: React.ReactNode) => (
    <>
      <View style={styles.row}>
        {/* Web: a rounded avatar tinted with the primary colour. */}
        <View style={[styles.iconBox, { backgroundColor: `${palette.primary}26` }]}>
          <Icon source={icon} color={palette.primary} size={24} />
        </View>
        <View style={styles.flex}>
          <Text style={{ color: palette.textSecondary }}>{label}</Text>
          {content}
        </View>
      </View>
      <Divider />
    </>
  );

  return (
    <Portal>
      <Dialog visible onDismiss={onDismiss}>
        {/* ---------- photo, name, close ---------- */}
        <View style={styles.header}>
          <UserPhoto user={user} size={40} />
          <Text style={[styles.name, { color: palette.textPrimary }]}>{user.name}</Text>
          <IconButton icon="close" accessibilityLabel={t.mobile.close} onPress={onDismiss} />
        </View>

        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView>
            {row(
              'email-outline',
              t.listItem.tooltip.email,
              <Text style={[styles.value, { color: palette.textPrimary }]} selectable>
                {user.email}
              </Text>
            )}
            {row(
              'phone-outline',
              t.listItem.tooltip.phone,
              <Text style={[styles.value, { color: palette.textPrimary }]} selectable>
                {user.phone}
              </Text>
            )}
            {row(
              'shield-account-outline',
              t.listItem.tooltip.roles,
              <View style={styles.roles}>
                <RoleChips roles={user.organization_roles} />
              </View>
            )}
          </ScrollView>
        </Dialog.ScrollArea>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 20,
    paddingRight: 8,
    paddingBottom: 8,
  },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 16 },
  scrollArea: { paddingHorizontal: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  value: { fontFamily: fonts.semiBold, fontSize: 16, marginTop: 2 },
  roles: { marginTop: 4 },
});
