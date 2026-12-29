import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { InventoryTransferType } from '../../../../api/modules/procurement/inventoryTransfers/services';
import { dictionary } from '../../../../i18n';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import InventoryTransferForm from './form/InventoryTransferForm';

// Port of live-repo inventoryTransfer/InventoryTransferActionTail.jsx.
// WEB-QUIRK: web shows the "+" without checking INVENTORY_TRANSFERS_CREATE; kept as is.

type Props = {
  type: InventoryTransferType;
  onNotice: (message: string) => void;
};

export default function InventoryTransferActionTail({ type, onNotice }: Props) {
  const { activeStore, mainStore } = useStoreProfile();
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newInventoryTransfer}
        onPress={() => setOpen(true)}
      />
      {open && activeStore ? (
        <InventoryTransferForm
          type={type}
          activeStore={activeStore}
          mainStore={mainStore}
          onClose={() => setOpen(false)}
          onSaved={onNotice}
        />
      ) : null}
    </>
  );
}
