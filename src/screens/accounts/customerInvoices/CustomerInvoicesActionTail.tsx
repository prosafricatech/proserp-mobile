import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import FuelVoucherInvoices from '../../fuelStations/fuelVoucherInvoices/FuelVoucherInvoices';

const tips = dictionary.tooltips;

// The + of live-repo CustomerInvoices.tsx's toolbar: organizations running Fuel Stations raise a
// Fuel Voucher invoice from here once the Fuel Voucher Invoices type is picked.
export default function CustomerInvoicesActionTail({ source }: { source: string }) {
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const [openFuelInvoiceDialog, setOpenFuelInvoiceDialog] = useState(false);

  const canCreateFuelInvoices =
    organizationHasSubscribed(MODULES.FUEL_STATION) &&
    checkOrganizationPermission([PERMISSIONS.STORES_REPORTS, PERMISSIONS.FUEL_STATIONS_REPORTS]);

  if (!canCreateFuelInvoices) return null;

  return (
    <>
      {source === 'fuel_voucher' ? (
        <IconButton
          icon="plus"
          mode="contained"
          accessibilityLabel={tips.newFuelVoucherInvoice}
          onPress={() => setOpenFuelInvoiceDialog(true)}
        />
      ) : null}
      {openFuelInvoiceDialog ? (
        <FuelVoucherInvoices onClose={() => setOpenFuelInvoiceDialog(false)} />
      ) : null}
    </>
  );
}
