// Port of the RoleAccordion summary in live-repo organizations/profile/roles/OrganizationRoles.tsx:
// the role's name and description, with its Edit and Delete actions. Pressing the card opens
// the role's permissions (web expands the accordion).

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';
import type { OrganizationRole } from '../../../../api/modules/organizations/roles/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.organizationProfile.roles;

type Props = {
  role: OrganizationRole;
  onOpenPermissions: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export default function RoleCard({ role, onOpenPermissions, onEdit, onDelete }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();

  // Web: role 1 (the built-in admin role) can be neither edited nor deleted.
  const isEditableRole = role.id > 1;
  // WEB-QUIRK: web shows Edit to everyone who sees the tab (no permission check), and gates
  // Delete with ROLES_ADD; kept.
  const canDelete = isEditableRole && checkOrganizationPermission(PERMISSIONS.ROLES_ADD);

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        style={styles.summary}
        onPress={onOpenPermissions}
        accessibilityRole="button"
        accessibilityLabel={format(t.mobile.openPermissions, { roleName: role.name })}
        android_ripple={{ color: palette.divider }}
      >
        <View style={styles.text}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{role.name}</Text>
          {role.description ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {role.description}
            </Text>
          ) : null}
        </View>
        <Icon source="chevron-right" size={22} color={palette.textSecondary} />
      </Pressable>

      {isEditableRole ? (
        <View style={[styles.actions, { borderColor: palette.divider }]}>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={format(t.mobile.editRole, { roleName: role.name })}
            onPress={onEdit}
          />
          {canDelete ? (
            <IconButton
              icon="delete-outline"
              size={20}
              iconColor={palette.error}
              accessibilityLabel={format(t.mobile.deleteRole, { roleName: role.name })}
              onPress={onDelete}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', borderTopWidth: 1 },
});
