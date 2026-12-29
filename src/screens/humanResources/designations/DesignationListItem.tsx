import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { Designation } from '../../../api/modules/humanResources/designations/services';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DesignationItemActions from './DesignationItemActions';

type Props = { designation: Designation };

export default function DesignationListItem({ designation }: Props) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {designation.title}
          </Text>
          {designation.code ? (
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {designation.code}
            </Text>
          ) : null}
          {designation.description ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {designation.description}
            </Text>
          ) : null}
        </View>
        <DesignationItemActions designation={designation} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
});
