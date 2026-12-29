import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import type { StockListItem as StockRow } from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import type { NoticeState } from '../shared/Notice';
import ConvertToAssetForm from './ConvertToAssetForm';
import ItemMovement from './ItemMovement';

const t = dictionary.procurementExtra.stores.stock;

// Port of live-repo storeStock/StockListItemAction.jsx: Movement (not for Asset products) and
// Convert to Asset (Inventory with stock, Asset Register subscription and Assets:Create).
export default function StockListItemAction({
  productStock,
  onNotice,
}: {
  productStock: StockRow;
  onNotice: (notice: NoticeState) => void;
}) {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);

  const canConvertToAsset =
    productStock.type === 'Inventory' &&
    productStock.balance > 0 &&
    organizationHasSubscribed(MODULES.ASSET_REGISTER) &&
    checkOrganizationPermission([PERMISSIONS.ASSETS_CREATE]);

  // Asset products are tracked one by one in the asset register, not by stock movements, so
  // their movement report would always be empty.
  const hasMovement = productStock.type !== 'Asset';

  if (!hasMovement && !canConvertToAsset) return null;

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
          />
        }
      >
        {hasMovement ? (
          <Menu.Item
            leadingIcon="timeline-outline"
            title={t.movement}
            onPress={() => {
              setMenuOpen(false);
              setMovementOpen(true);
            }}
          />
        ) : null}
        {canConvertToAsset ? (
          <Menu.Item
            leadingIcon="package-variant-closed"
            title={t.convertToAsset}
            onPress={() => {
              setMenuOpen(false);
              setConvertOpen(true);
            }}
          />
        ) : null}
      </Menu>

      {movementOpen ? (
        <ItemMovement productStock={productStock} toggleOpen={setMovementOpen} />
      ) : null}
      {canConvertToAsset && convertOpen ? (
        <ConvertToAssetForm
          productStock={productStock}
          onClose={() => setConvertOpen(false)}
          onSaved={(message) => onNotice({ message })}
        />
      ) : null}
    </>
  );
}
