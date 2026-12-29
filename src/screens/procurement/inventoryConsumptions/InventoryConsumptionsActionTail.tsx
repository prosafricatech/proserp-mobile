import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { Store } from '../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useConsumptionNotice } from './consumptionShared';
import InventoryConsumptionForm from './form/InventoryConsumptionForm';

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptionsActionTail.tsx: the
// "New Inventory Consumption" button, for users with INVENTORY_CONSUMPTIONS_CREATE.
export default function InventoryConsumptionsActionTail({
  consumptionTab = false,
  activeStore = null,
}: {
  consumptionTab?: boolean;
  activeStore?: Store | null;
}) {
  const { checkOrganizationPermission } = useAuth();
  const notify = useConsumptionNotice();
  const [formOpen, setFormOpen] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.INVENTORY_CONSUMPTIONS_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newInventoryConsumptions}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <InventoryConsumptionForm
          consumptionTab={consumptionTab}
          activeStore={activeStore}
          onClose={() => setFormOpen(false)}
          onSaved={(message) => notify({ message })}
        />
      ) : null}
    </>
  );
}
