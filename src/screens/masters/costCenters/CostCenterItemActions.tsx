import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import type { CostCenter } from '../../../api/modules/masters/types';
import { PERMISSIONS as P } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import CostCenterForm from './CostCenterForm';

// Port of live-repo masters/costCenters/CostCenterAction.tsx. Web's menu has Edit only: its
// Delete branch is unreachable (no menu item) and the delete call is commented out, so mobile
// offers no Delete either.
type Props = { costCenter: CostCenter };
export default function CostCenterItemActions({ costCenter }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const canManage = checkOrganizationPermission(P.COST_CENTERS_ALL);
  const common = dictionary.masters.common;
  if (!canManage) return null;
  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-vertical"
            accessibilityLabel={common.edit}
            onPress={() => setMenuOpen(true)}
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
      </Menu>
      <CostCenterForm
        visible={editOpen}
        costCenter={costCenter}
        onDismiss={() => setEditOpen(false)}
      />
    </>
  );
}
