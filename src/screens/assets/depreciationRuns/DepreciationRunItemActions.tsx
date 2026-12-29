// Port of live-repo assets/depreciationRuns/DepreciationRunItemAction.tsx: a run's actions menu.
// View (anyone who can open the page) shows the run with its PDF and Excel; Roll Back
// (ASSETS_DEPRECIATE) asks web's confirmation, then removes the run's entries and journals. Only
// the latest run can be rolled back; the backend refuses the others and its message is shown.
// The messages go to the list (onNotice), which outlives a row that a rollback removes.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  depreciationRunsApi,
  type DepreciationRun,
} from '../../../api/modules/assets/depreciationRuns/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { assetKeys } from '../assetQueries';
import DepreciationRunView from './DepreciationRunView';

const t = dictionary.assets.depreciationRuns;
const actionLabels = t.list.actionsTitle.labels;

type Props = {
  run: DepreciationRun;
  onNotice: (message: string) => void;
};

export default function DepreciationRunItemActions({ run, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [confirmRollback, setConfirmRollback] = useState(false);

  const canRollback = checkOrganizationPermission([PERMISSIONS.ASSETS_DEPRECIATE]);

  // ---------- Roll back (web rollbackRun) ----------
  const rollbackRun = useMutation({
    mutationFn: () => depreciationRunsApi.rollback(run.id),
    onSuccess: () => {
      // Web shows its own text here, not the server's message.
      onNotice(t.form.messages.rollbackSuccess);
      // Web ['depreciationRuns'] and ['assets']: the assets' net book values go back too.
      void queryClient.invalidateQueries({
        queryKey: assetKeys.depreciationRuns.list(organizationId),
      });
      void queryClient.invalidateQueries({ queryKey: assetKeys.register.list(organizationId) });
    },
    onError: (error) => onNotice(getErrorMessage(error, t.mobile.somethingWentWrong)),
  });

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={t.list.labels.actions}
            disabled={rollbackRun.isPending}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={actionLabels.view}
          onPress={() => {
            setMenuOpen(false);
            setViewOpen(true);
          }}
        />
        {canRollback ? (
          <Menu.Item
            // Web draws the rollback icon in the error colour.
            leadingIcon={({ size }) => <Icon source="restart" size={size} color={palette.error} />}
            title={actionLabels.rollback}
            onPress={() => {
              setMenuOpen(false);
              setConfirmRollback(true);
            }}
          />
        ) : null}
      </Menu>

      {viewOpen ? <DepreciationRunView run={run} onClose={() => setViewOpen(false)} /> : null}

      <ConfirmDialog
        visible={confirmRollback}
        title={t.list.dialog.showDialog.title}
        message={t.list.dialog.showDialog.content}
        confirmLabel={t.mobile.yes}
        onCancel={() => setConfirmRollback(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmRollback(false);
          rollbackRun.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
