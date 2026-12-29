// Port of live-repo organizations/profile/users/InvitationQueueItem.tsx: one queued invitee,
// with a button to remove it and, for a registered user, the roles to tick (shown at first,
// collapsible).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Checkbox, Divider, IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { initials } from '../../../../navigation/AppDrawerContent';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.organizationProfile.users.mobile;

type RoleId = number | string;

export type Invitee = {
  id: RoleId;
  name: string;
  email: string;
  // Web marks an email with no account by naming it "Not Registered".
  registered: boolean;
  roles?: { id: RoleId; name: string }[];
  selectedRoles: RoleId[];
};

const hasRole = (ids: RoleId[], id: RoleId) => ids.some((x) => String(x) === String(id));

export default function InvitationQueueItem({
  invitee,
  onChangeRoles,
  onRemove,
}: {
  invitee: Invitee;
  onChangeRoles: (selectedRoles: RoleId[]) => void;
  onRemove: () => void;
}) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(true);
  const name = invitee.registered ? invitee.name : t.notRegistered;

  const toggle = (id: RoleId) =>
    onChangeRoles(
      hasRole(invitee.selectedRoles, id)
        ? invitee.selectedRoles.filter((x) => String(x) !== String(id))
        : [...invitee.selectedRoles, id]
    );

  return (
    <View style={styles.item}>
      <View style={styles.row}>
        <Avatar.Text
          size={40}
          label={initials(name)}
          style={{ backgroundColor: palette.textSecondary }}
        />
        <View style={styles.flex}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{name}</Text>
          <Text style={{ color: palette.textSecondary }}>{invitee.email}</Text>
        </View>
        {invitee.registered ? (
          <IconButton
            icon={expanded ? 'chevron-up' : 'chevron-down'}
            accessibilityLabel={expanded ? t.hideRoles : t.showRoles}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((value) => !value)}
          />
        ) : null}
        <IconButton
          icon="close"
          iconColor={palette.error}
          accessibilityLabel={t.removeInvitee}
          onPress={onRemove}
        />
      </View>

      {invitee.registered && expanded
        ? (invitee.roles ?? []).map((role) => (
            <Checkbox.Item
              key={String(role.id)}
              label={role.name}
              position="leading"
              mode="android"
              status={hasRole(invitee.selectedRoles, role.id) ? 'checked' : 'unchecked'}
              onPress={() => toggle(role.id)}
              labelStyle={styles.label}
              style={styles.role}
            />
          ))
        : null}

      <Divider />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold },
  role: { paddingLeft: 32, paddingRight: 0 },
  label: { textAlign: 'left' },
});
