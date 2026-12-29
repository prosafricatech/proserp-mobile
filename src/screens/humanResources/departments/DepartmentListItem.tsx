import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { Department } from '../../../api/modules/humanResources/departments/services';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DepartmentItemActions from './DepartmentItemActions';

type Props = { department: Department };

export default function DepartmentListItem({ department }: Props) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {department.name}
          </Text>
          {department.code ? (
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {department.code}
            </Text>
          ) : null}
          {department.description ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {department.description}
            </Text>
          ) : null}
        </View>
        <DepartmentItemActions department={department} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
});
