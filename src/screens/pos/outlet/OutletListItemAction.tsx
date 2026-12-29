import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import type { Outlet } from '../../../api/modules/pos/outlets/types';
import { dictionary } from '../../../i18n';
import OutletFormDialog from './OutletFormDialog';

const tips = dictionary.tooltips;

// Port of live-repo pos/outlet/OutletListItemAction.tsx. Web offers "Edit" only (its "Delete"
// item is commented out) and gates neither.
export default function OutletListItemAction({
  outlet,
  onNotice,
}: {
  outlet: Outlet;
  onNotice: (message: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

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
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={tips.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
      </Menu>
      {editOpen ? (
        <OutletFormDialog outlet={outlet} onClose={() => setEditOpen(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
