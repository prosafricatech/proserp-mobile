// Port of live-repo fuelStation/shifts/SalesShiftsActionTail.jsx: the "Add Sales Shift" button,
// shown with FUEL_SALES_SHIFTS_CREATE only, and the new-shift SaleShiftForm it opens. Web reads
// the station from StationFormContext; here it is the `station` prop (the form is a portal).

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import SaleShiftForm from './form/SaleShiftForm';

type Props = {
  station: FuelStation;
  // The list's snackbar: the form's save message outlives the form.
  onNotice?: (message: string) => void;
};

export default function SalesShiftsActionTail({ station, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.FUEL_SALES_SHIFTS_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addSalesShift}
        onPress={() => setFormOpen(true)}
        style={styles.button}
      />
      {formOpen ? (
        <SaleShiftForm station={station} onClose={() => setFormOpen(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
