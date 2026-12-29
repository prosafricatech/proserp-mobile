// Port of live-repo fuelStation/shifts/SalesShiftsItemAction.jsx: a shift row's menu.
// - View (always): the shift document (SalesShiftDocumentDialog, with the station).
// - Edit: loads the shift (web EditShift, ['showshiftDetails', { id }]) and opens the shift form.
// - Delete: after web's confirmation.
// Edit and Delete are offered with FUEL_SALES_SHIFTS_UPDATE / _DELETE, with
// FUEL_SALES_SHIFTS_BACKDATE, or to anyone when the shift ends today (web's rule).
// Messages go to the list's snackbar (`onNotice`), which stays when the deleted row goes.
//
// Deviation: when the shift cannot be loaded for Edit, web opens an empty new-shift form; here the
// dialog shows the error (or the offline notice) with a retry.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { salesShiftsApi } from '../../../api/modules/fuelStations/salesShifts/services';
import type {
  FuelStation,
  SalesShift,
  SalesShiftDetail,
} from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { fuelKeys } from '../fuelQueries';
import { isUnavailableOffline } from '../shared/fuelReferenceQueries';
import SaleShiftForm from './form/SaleShiftForm';
import SalesShiftDocumentDialog from './SalesShiftDocumentDialog';

const t = dictionary.fuelStations.shiftDocument.list;
const tips = dictionary.tooltips;

type Props = {
  shift: SalesShift;
  station: FuelStation;
  onNotice: (message: string) => void;
};

// Web EditShift: the shift form opens once the shift is loaded.
function EditShift({
  shift,
  station,
  onClose,
  onNotice,
}: {
  shift: SalesShift;
  station: FuelStation;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const detailQuery = useQuery({
    queryKey: fuelKeys.salesShifts.detail(authOrganization?.organization.id, shift.id),
    queryFn: () => salesShiftsApi.show(shift.id),
  });

  // The form starts from the shift as it loaded when Edit opened. Its own saves refresh this
  // key; the refetch must not close the form (adjusted while rendering, not in an effect).
  const [loadedShift, setLoadedShift] = useState<SalesShiftDetail | null>(null);
  if (!loadedShift && detailQuery.data && !detailQuery.isFetching) {
    setLoadedShift(detailQuery.data);
  }

  if (loadedShift) {
    return (
      <SaleShiftForm station={station} shift={loadedShift} onClose={onClose} onNotice={onNotice} />
    );
  }

  const unavailable = isUnavailableOffline(detailQuery);
  return (
    <FullScreenDialog
      title={format(dictionary.fuelStations.shifts.titles.edit, { shiftNo: shift.shiftNo })}
      closeLabel={tips.close}
      onDismiss={onClose}
      loading={!detailQuery.isError && !unavailable}
    >
      {detailQuery.isError ? (
        <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : unavailable ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : null}
    </FullScreenDialog>
  );
}

export default function SalesShiftsItemActions({ shift, station, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ---- Web's rule: a shift that ends today can be changed by anyone ----
  const canUpdate = checkOrganizationPermission([PERMISSIONS.FUEL_SALES_SHIFTS_UPDATE]);
  const canDelete = checkOrganizationPermission([PERMISSIONS.FUEL_SALES_SHIFTS_DELETE]);
  const canBackdate = checkOrganizationPermission([PERMISSIONS.FUEL_SALES_SHIFTS_BACKDATE]);
  const isToday = !!shift.shift_end && dayjs(shift.shift_end).isSame(dayjs(), 'day');
  const canEdit = canUpdate || isToday || canBackdate;
  const canDeleteShift = canDelete || isToday || canBackdate;

  // ---- Delete (web deleteSalesShift) ----
  const deleteShift = useMutation({
    mutationFn: () => salesShiftsApi.remove(shift.id),
    onSuccess: (data) => {
      // Web ['salesShifts']: every station's shifts list; mobile also drops the shift's detail.
      void queryClient.invalidateQueries({ queryKey: fuelKeys.salesShifts.list(organizationId) });
      void queryClient.invalidateQueries({
        queryKey: fuelKeys.salesShifts.detail(organizationId, shift.id),
      });
      onNotice(data?.message || t.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.deleteFailed)),
  });

  const open = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={tips.view}
          onPress={open(() => setViewOpen(true))}
        />
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={tips.edit}
            onPress={open(() => setEditOpen(true))}
          />
        ) : null}
        {canDeleteShift ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={tips.delete}
            titleStyle={{ color: palette.error }}
            disabled={deleteShift.isPending}
            onPress={open(() => setConfirmDelete(true))}
          />
        ) : null}
      </Menu>

      {viewOpen ? (
        <SalesShiftDocumentDialog
          shiftId={shift.id}
          station={station}
          onClose={() => setViewOpen(false)}
        />
      ) : null}

      {editOpen ? (
        <EditShift
          shift={shift}
          station={station}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={tips.delete}
        message={t.confirmDelete}
        confirmLabel={tips.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmDelete(false);
          deleteShift.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
