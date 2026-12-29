// Port of live-repo invitations/InvitationListItem.tsx: an inviting organization, its logo, name,
// email, phone and status, with the Accept / Decline menu (InvitationItemActions). Web's list
// view and grid view show these same details in two layouts; the phone card shows them all, as
// web's grid card does. Web's tooltips become accessibility labels.

import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Card, Chip, Divider, Icon, Text } from 'react-native-paper';
import type { Invitation } from '../../api/modules/invitations/services';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import InvitationItemActions from './InvitationItemActions';

const tips = dictionary.tooltips;

type Props = {
  organization: Invitation;
  onNotice: (message: string) => void;
};

export default function InvitationListItem({ organization, onNotice }: Props) {
  const { palette } = useAppTheme();

  const details = [
    { key: 'email', icon: 'at', label: tips.email, value: organization.email },
    { key: 'phone', icon: 'phone-outline', label: tips.phone, value: organization.phone },
  ];

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          {organization.logo_path ? (
            <Image
              source={{ uri: organization.logo_path }}
              style={styles.logo}
              contentFit="cover"
              accessibilityLabel={organization.name}
            />
          ) : (
            // Web's MUI Avatar shows the name's first letter when there is no logo.
            <Avatar.Text
              size={48}
              label={(organization.name?.[0] ?? '?').toUpperCase()}
              style={{ backgroundColor: palette.textSecondary }}
            />
          )}
          <Text
            numberOfLines={2}
            accessibilityLabel={`${tips.organizationName}: ${organization.name}`}
            style={[styles.name, { color: palette.textPrimary }]}
          >
            {organization.name}
          </Text>
          <InvitationItemActions organization={organization} onNotice={onNotice} />
        </View>

        <Divider />

        {details.map((detail) =>
          detail.value ? (
            <View
              key={detail.key}
              accessible
              accessibilityLabel={`${detail.label}: ${detail.value}`}
              style={styles.detail}
            >
              <Icon source={detail.icon} size={20} color={palette.textSecondary} />
              <Text style={[styles.flex, { color: palette.textPrimary }]}>{detail.value}</Text>
            </View>
          ) : null
        )}

        {/* Web's status chip is always the primary colour. */}
        <View
          accessible
          accessibilityLabel={`${tips.status}: ${organization.status ?? ''}`}
          style={styles.detail}
        >
          <Icon source="shield-check" size={20} color={palette.primary} />
          {organization.status ? (
            <Chip
              compact
              style={[styles.chip, { backgroundColor: palette.primary }]}
              textStyle={[styles.chipText, { color: palette.primaryContrast }]}
            >
              {organization.status}
            </Chip>
          ) : null}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 24 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 16 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  flex: { flex: 1 },
  chip: { alignSelf: 'flex-start' },
  chipText: { fontSize: 12 },
});
