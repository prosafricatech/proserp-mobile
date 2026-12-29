import type { DrawerNavigationProp } from '@react-navigation/drawer';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const tips = dictionary.tooltips;

type Props = {
  rfqId: number;
  onEdit: () => void;
  onDelete: () => void;
};

// Port of live-repo procurement/rfqs/listItem/RFQListItemAction.tsx: open the RFQ page,
// edit (RFQs:Edit) and delete (RFQs:Delete).
export default function RFQListItemAction({ rfqId, onEdit, onDelete }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const navigation = useNavigation<DrawerNavigationProp<DrawerParamList>>();

  return (
    <View style={styles.actions}>
      <IconButton
        icon="open-in-new"
        size={20}
        accessibilityLabel={tips.openRfq}
        onPress={() => navigation.navigate('RfqDetail', { id: rfqId })}
      />
      {checkOrganizationPermission(PERMISSIONS.RFQS_EDIT) ? (
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editRfq}
          onPress={onEdit}
        />
      ) : null}
      {checkOrganizationPermission(PERMISSIONS.RFQS_DELETE) ? (
        <IconButton
          icon="delete-outline"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.deleteRfq}
          onPress={onDelete}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
