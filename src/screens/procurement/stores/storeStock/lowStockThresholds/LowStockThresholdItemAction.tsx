import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  lowStockThresholdsApi,
  type LowStockThreshold,
} from '../../../../../api/modules/procurement/stores/lowStockThresholds/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import type { NoticeState } from '../../shared/Notice';
import { lowStockThresholdsKey } from '../../shared/storeKeys';

const t = dictionary.procurementExtra.stores.lowStock;

// Port of live-repo lowStockThresholds/LowStockThresholdItemAction.jsx: Delete, after a
// confirmation.
export default function LowStockThresholdItemAction({
  lowStockAlert,
  onNotice,
}: {
  lowStockAlert: LowStockThreshold;
  onNotice: (notice: NoticeState) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteThreshold = useMutation({
    mutationFn: () => lowStockThresholdsApi.remove(lowStockAlert.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: lowStockThresholdsKey(authOrganization?.organization.id),
      });
      onNotice({ message: data?.message ?? '' });
    },
    onError: (error) => onNotice({ message: getErrorMessage(error), isError: true }),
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
          />
        }
      >
        <Menu.Item
          leadingIcon="delete-outline"
          title={t.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>
      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteTitle}
        message={t.deleteContent}
        confirmLabel={t.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteThreshold.mutate();
        }}
      />
    </>
  );
}
