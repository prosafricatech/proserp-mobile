// Port of live-repo projectManagement/projects/profile/projectUsers/ProjectUsersListItem.tsx: the
// user's picture, name, email and phone ("N/A" when missing), with the Detach button.
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Text } from 'react-native-paper';
import type { ProjectUser } from '../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import ProjectUserItemActions from './ProjectUserItemActions';

const t = dictionary.projectManagement.core.projectUsers;
const tips = dictionary.tooltips;

const AVATAR_SIZE = 40;

type Props = {
  user: ProjectUser;
  projectId: number;
  costCenterId?: number;
  onNotice: (message: string) => void;
};

export default function ProjectUsersListItem({ user, projectId, costCenterId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const phone = user.phone || t.notAvailable;

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {/* Web MUI Avatar: the profile picture, or the name's first letter. */}
      {user.profile_pic ? (
        <Image
          source={{ uri: user.profile_pic }}
          style={styles.picture}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Avatar.Text
          size={AVATAR_SIZE}
          label={(user.name ?? '').charAt(0).toUpperCase()}
          style={{ backgroundColor: palette.primary }}
        />
      )}

      <View style={styles.body}>
        <Text
          accessibilityLabel={`${tips.name}: ${user.name}`}
          style={[styles.name, { color: palette.textPrimary }]}
        >
          {user.name}
        </Text>
        {user.email ? (
          <Text
            accessibilityLabel={`${tips.email}: ${user.email}`}
            style={{ color: palette.textSecondary }}
          >
            {user.email}
          </Text>
        ) : null}
        <Text
          accessibilityLabel={`${tips.phone}: ${phone}`}
          style={{ color: palette.textSecondary }}
        >
          {phone}
        </Text>
      </View>

      <ProjectUserItemActions
        user={user}
        projectId={projectId}
        costCenterId={costCenterId}
        onNotice={onNotice}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  picture: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2 },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
});
