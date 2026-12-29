// Port of live-repo projectManagement/projects/ProjectListItem.tsx: the project's name (opens
// its profile) and description ("—" when empty), with the row actions on the right.
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Project } from '../../../api/modules/projectManagement/types';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ProjectItemActions from './ProjectItemActions';

const tips = dictionary.tooltips;

type Props = {
  project: Project;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function ProjectListItem({ project, onNotice }: Props) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();
  const description = project.description || '—';

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {/* Web opens the profile from the name; mobile makes the whole text block the target. */}
      <Pressable
        style={styles.body}
        accessibilityRole="link"
        accessibilityLabel={`${tips.projectName}: ${project.name}`}
        onPress={() => navigation.navigate('ProjectProfile', { id: project.id })}
      >
        <Text numberOfLines={2} style={[styles.name, { color: palette.textPrimary }]}>
          {project.name}
        </Text>
        <Text
          numberOfLines={2}
          accessibilityLabel={`${tips.description}: ${description}`}
          style={{ color: palette.textSecondary }}
        >
          {description}
        </Text>
      </Pressable>

      <ProjectItemActions project={project} onNotice={onNotice} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
    paddingVertical: 6,
    minHeight: 56,
  },
  body: { flex: 1, paddingVertical: 6, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
});
