import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import PriceListsExcel from './excel/PriceListsExcel';
import PriceListForm from './form/PriceListForm';

const x = dictionary.posExtra.masters.priceLists;

type Props = {
  fuelPriceLists?: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/priceLists/PriceListsActionTail.tsx: for Price Lists:Create, a menu
// with "Add Price List" and "Price List Excel".
export default function PriceListsActionTail({ fuelPriceLists, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<'form' | 'excel' | null>(null);

  const open = (dialog: 'form' | 'excel') => {
    setMenuOpen(false);
    setOpenDialog(dialog);
  };
  const close = () => setOpenDialog(null);

  if (!checkOrganizationPermission(PERMISSIONS.PRICE_LISTS_CREATE)) return null;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="plus"
            mode="outlined"
            accessibilityLabel={dictionary.masters.common.add}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="checkbox-marked-circle-plus-outline"
          title={x.addPriceList}
          onPress={() => open('form')}
        />
        <Menu.Item
          leadingIcon="file-excel"
          title={x.priceListExcel}
          onPress={() => open('excel')}
        />
      </Menu>

      {openDialog === 'form' ? (
        <PriceListForm fuelPriceLists={fuelPriceLists} onClose={close} onNotice={onNotice} />
      ) : null}
      {openDialog === 'excel' ? <PriceListsExcel onClose={close} onNotice={onNotice} /> : null}
    </>
  );
}
