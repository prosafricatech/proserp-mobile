// Port of the row menu in live-repo bioProduction/batches/BatchListItem.tsx: edit (EditDialog)
// and delete (after a confirmation). A closed batch can be neither edited nor deleted, so its row
// has no menu; neither has a row the person may not change.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { batchesApi } from '../../../api/modules/bioProduction/batches/services';
import type { Batch } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import { useBioAccess } from '../shared/useBioAccess';
import EditDialog from './dialogs/EditDialog';

const common = dictionary.bioProduction.common;
const text = dictionary.bioProduction.batches;

type Props = {
  batch: Batch;
  /** The page's notice: a deleted row unmounts, so the page shows the message. */
  onNotice: (message: string) => void;
};

export default function BatchItemActions({ batch, onNotice }: Props) {
  const { palette } = useAppTheme();
  const access = useBioAccess().batches;
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // ---------- Delete ----------

  const removal = useMutation({
    mutationFn: () => batchesApi.remove(batch.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: bioKeys.batches.list(organizationId) });
      onNotice(data.message);
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  const open = batch.status === 'on progress';
  const canEdit = open && access.manage;
  const canDelete = open && access.delete;

  if (!canEdit && !canDelete) return null;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            style={styles.button}
            accessibilityLabel={common.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={text.actions.edit}
            onPress={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={text.actions.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirmOpen(true);
            }}
          />
        ) : null}
      </Menu>

      {editOpen ? (
        <EditDialog batch={batch} onClose={() => setEditOpen(false)} onNotice={onNotice} />
      ) : null}

      <ConfirmDialog
        visible={confirmOpen}
        title={common.confirmDeleteTitle}
        message={text.dialogs.confirmDeleteBatch}
        confirmLabel={common.delete}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          removal.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
