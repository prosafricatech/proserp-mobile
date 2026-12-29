// Port of live-repo fuelStation/dippings/DippingsItemAction.tsx: a dipping row's View (the
// dipping document) and Delete (after a confirmation). Web's Edit is commented out, so dippings
// change through the shift form only. Delete has no permission check on web, and none here:
// the server decides.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { dippingsApi } from '../../../api/modules/fuelStations/dippings/services';
import type { Dipping } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { fuelKeys } from '../fuelQueries';
import DippingDocument from './DippingDocument';

const t = dictionary.fuelStations.dippings;
const common = dictionary.masters.common;

export default function DippingItemActions({ dipping }: { dipping: Dipping }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  // ---------- Delete (web deleteDipping) ----------
  const deleteDipping = useMutation({
    mutationFn: () => dippingsApi.remove(dipping.id),
    onSuccess: (data) => {
      // Web ['stationDippings']: every station's dippings list.
      void queryClient.invalidateQueries({
        queryKey: fuelKeys.dippings.list(authOrganization?.organization.id),
      });
      setNotice(data?.message || common.deleted);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.actions.deleteFailed)),
  });

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.tooltips.actions}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={dictionary.processApproval.form.documents.view}
          onPress={() => {
            setMenuOpen(false);
            setViewOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={common.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {viewOpen ? <DippingDocument dipping={dipping} onClose={() => setViewOpen(false)} /> : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={common.delete}
        message={t.actions.confirmDelete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmDelete(false);
          deleteDipping.mutate();
        }}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
