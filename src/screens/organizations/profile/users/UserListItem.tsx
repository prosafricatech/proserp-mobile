// Port of live-repo organizations/profile/users/UserListItem.tsx: one user of the organization.
// Mobile shows one card with the content of web's list row and grid card: photo, name, email,
// phone, roles and status, with the actions menu. Tapping it opens UserDetail like web's row.

import { Image } from 'expo-image';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Card, Chip, Icon, Text } from 'react-native-paper';
import type { OrganizationProfileUser } from '../../../../api/modules/organizations/users/services';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { initials } from '../../../../navigation/AppDrawerContent';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import UserDetail from './UserDetail';
import UserItemActions from './UserItemActions';

const t = dictionary.organizationProfile.users.listItem;

// Web: invited → primary, suspended → error, anything else → success.
export const statusColor = (palette: Palette, status?: string | null) =>
  status === 'invited' ? palette.primary : status === 'suspended' ? palette.error : palette.success;

// Web shows the raw status; mobile shows web's translated status when it has one.
export const statusLabel = (status?: string | null) =>
  (status && t.messages.status[status as keyof typeof t.messages.status]) || status || '';

export function UserPhoto({ user, size }: { user: OrganizationProfileUser; size: number }) {
  const { palette } = useAppTheme();
  return user.photo_path ? (
    <Image
      source={{ uri: user.photo_path }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      contentFit="cover"
      accessibilityLabel={user.name}
    />
  ) : (
    <Avatar.Text
      size={size}
      label={initials(user.name)}
      style={{ backgroundColor: palette.textSecondary }}
    />
  );
}

// Web JumboChipsGroup: the first `max` role names, then "+N".
export function RoleChips({
  roles,
  max,
}: {
  roles?: OrganizationProfileUser['organization_roles'];
  max?: number;
}) {
  const list = roles ?? [];
  const shown = max ? list.slice(0, max) : list;
  if (!list.length) return null;
  return (
    <View style={styles.chips}>
      {shown.map((role) => (
        <Chip key={String(role.id)} compact>
          {role.name}
        </Chip>
      ))}
      {list.length > shown.length ? <Chip compact>{`+${list.length - shown.length}`}</Chip> : null}
    </View>
  );
}

export default function UserListItem({
  user,
  organization,
}: {
  user: OrganizationProfileUser;
  organization: Organization;
}) {
  const { palette } = useAppTheme();
  const [detailOpen, setDetailOpen] = useState(false);
  const color = statusColor(palette, user.status);

  const line = (icon: string, value: string | null | undefined, label: string) => (
    <View style={styles.line} accessibilityLabel={`${label}: ${value ?? ''}`}>
      <Icon source={icon} size={18} color={palette.textSecondary} />
      <Text style={[styles.flex, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <>
      <Card
        mode="outlined"
        style={[styles.card, { backgroundColor: palette.paper }]}
        onPress={() => setDetailOpen(true)}
      >
        <Card.Content style={styles.content}>
          {/* ---------- photo, name, actions ---------- */}
          <View style={styles.row}>
            <UserPhoto user={user} size={48} />
            <Text
              style={[styles.name, { color: palette.textPrimary }]}
              accessibilityLabel={`${t.tooltip.name}: ${user.name}`}
            >
              {user.name}
            </Text>
            <UserItemActions user={user} organization={organization} />
          </View>

          {/* ---------- email, phone, status ---------- */}
          {line('at', user.email, t.tooltip.email)}
          {line('phone-outline', user.phone, t.tooltip.phone)}
          <View style={styles.line} accessibilityLabel={t.tooltip.status}>
            <Icon source="shield-check" size={18} color={color} />
            <Chip
              compact
              style={{ backgroundColor: color }}
              textStyle={{ color: palette.primaryContrast }}
            >
              {statusLabel(user.status)}
            </Chip>
          </View>

          {/* ---------- roles (web grid: three, then +N) ---------- */}
          <View accessibilityLabel={t.tooltip.roles}>
            <RoleChips roles={user.organization_roles} max={3} />
          </View>
        </Card.Content>
      </Card>

      {detailOpen ? <UserDetail user={user} onDismiss={() => setDetailOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 6 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 16 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
