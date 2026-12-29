// Port of live-repo fuelStation/Stations/StationItemAction.tsx: a station row's Edit (the
// StationForm, filled from the row) and Delete (after a confirmation). Web checks no permission
// for either, so neither does mobile: the server decides.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { stationsApi } from '../../../api/modules/fuelStations/stations/services';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { fuelKeys } from '../fuelQueries';
import StationForm from './form/StationForm';

const t = dictionary.fuelStations.stations;
const common = dictionary.masters.common;

export default function StationItemActions({ station }: { station: FuelStation }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  // ---------- Delete (web deleteStation) ----------
  const deleteStation = useMutation({
    mutationFn: () => stationsApi.remove(station.id),
    onSuccess: () => {
      // Web ['stations']. The station pickers hold the whole station too.
      void queryClient.invalidateQueries({ queryKey: fuelKeys.stations.list(organizationId) });
      void queryClient.invalidateQueries({ queryKey: fuelKeys.userStations(organizationId) });
      // Web shows its own text here, not the server's message.
      setNotice(t.actions.deleted);
    },
    // Mobile shows the server's reason when it gives one (web always shows its own text).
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
          leadingIcon="pencil-outline"
          title={common.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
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

      {editOpen ? (
        <StationForm station={station} onClose={() => setEditOpen(false)} onSaved={setNotice} />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={common.delete}
        message={t.actions.confirmDelete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmDelete(false);
          deleteStation.mutate();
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
