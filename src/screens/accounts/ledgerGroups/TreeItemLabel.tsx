import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { ledgersApi, type LedgerGroup } from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { invalidateLedgerQueries } from '../ledgers/ledgerQueries';
import CreateLedgerGroup from './CreateLedgerGroup';

const g = dictionary.accountsExtra.ledgers.groups;

// Port of live-repo accounts/ledgerGroups/TreeItemLabel.tsx: the group name and, for groups the
// organization created (is_editable === 1), the edit and delete buttons with their dialogs.
// Mobile also puts the tree item's chevron here, so the name toggles the sub-groups while the
// buttons stay separate touch (and screen reader) targets.
export default function TreeItemLabel({
  node,
  expanded,
  onToggle,
  onNotice,
}: {
  node: LedgerGroup;
  // Undefined when the group has no sub-groups.
  expanded?: boolean;
  onToggle: () => void;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [openEdit, setOpenEdit] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);

  // Web: a success or a failure both close the confirmation with a snackbar.
  const deleteGroup = useMutation({
    mutationFn: () => ledgersApi.deleteLedgerGroup(node.id),
    onSuccess: (data) => {
      invalidateLedgerQueries(queryClient, authOrganization?.organization.id);
      if (data?.message) onNotice(data.message);
      setOpenDelete(false);
    },
    onError: (error) => {
      onNotice(getErrorMessage(error));
      setOpenDelete(false);
    },
  });

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={node.name}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        style={({ pressed }) => [
          styles.label,
          pressed ? { backgroundColor: palette.background } : null,
        ]}
      >
        <View style={styles.chevron}>
          {expanded === undefined ? null : (
            <Icon
              source={expanded ? 'chevron-down' : 'chevron-right'}
              size={20}
              color={palette.textSecondary}
            />
          )}
        </View>
        <Text variant="bodyMedium" style={[styles.name, { color: palette.textPrimary }]}>
          {node.name}
        </Text>
      </Pressable>

      {node.is_editable === 1 ? (
        <>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={format(g.edit, { name: node.name })}
            onPress={() => setOpenEdit(true)}
          />
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={format(g.delete, { name: node.name })}
            onPress={() => setOpenDelete(true)}
          />

          {openEdit ? (
            <CreateLedgerGroup
              ledgerGroup={node}
              onClose={() => setOpenEdit(false)}
              onNotice={onNotice}
            />
          ) : null}
          <ConfirmDialog
            visible={openDelete}
            title={format(g.deleteTitle, { name: node.name })}
            message={format(g.deleteMessage, { name: node.name })}
            confirmLabel={g.confirmDelete}
            confirming={deleteGroup.isPending}
            onCancel={() => setOpenDelete(false)}
            onConfirm={() => deleteGroup.mutate()}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  label: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: 6,
  },
  chevron: { width: 24, alignItems: 'center' },
  name: { flex: 1, paddingVertical: 8 },
});
