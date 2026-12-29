// Port of live-repo projectManagement/projectCategories/ProjectCategoryListItem.tsx: the
// category's name and description ("—" when empty), with the row actions on the right.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { ProjectCategory } from '../../../api/modules/projectManagement/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ProjectCategoryItemActions from './ProjectCategoryItemActions';

const tips = dictionary.tooltips;

type Props = {
  category: ProjectCategory;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function ProjectCategoryListItem({ category, onNotice }: Props) {
  const { palette } = useAppTheme();
  const description = category.description || '—';

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.body}>
        <Text
          numberOfLines={2}
          accessibilityLabel={`${tips.categoryName}: ${category.name}`}
          style={[styles.name, { color: palette.textPrimary }]}
        >
          {category.name}
        </Text>
        <Text
          numberOfLines={2}
          accessibilityLabel={`${tips.description}: ${description}`}
          style={[styles.description, { color: palette.textSecondary }]}
        >
          {description}
        </Text>
      </View>

      <ProjectCategoryItemActions category={category} onNotice={onNotice} />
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
  description: { fontSize: 13 },
});
