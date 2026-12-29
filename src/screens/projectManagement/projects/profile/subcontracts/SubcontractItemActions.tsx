// Port of live-repo projectManagement/projects/profile/subcontracts/SubcontractItemAction.jsx: a
// subcontract's row menu. Edit (ProjectSubcontracts:Edit) loads the subcontract's details, then
// opens the form; Delete (ProjectSubcontracts:Delete) asks first. Web shows no menu when neither
// is allowed.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { subcontractsApi } from '../../../../../api/modules/projectManagement/subcontracts/services';
import type { Project, Subcontract } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import SubcontractForm from './SubcontractForm';

const t = dictionary.projectManagement.subcontracts;
const core = dictionary.projectManagement.core;
const tips = dictionary.tooltips;

type Props = {
  subcontract: Subcontract;
  project: Project;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function SubcontractItemActions({ subcontract, project, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuVisible, setMenuVisible] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canEdit = checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_DELETE);

  // ---------- delete (web deleteSubContract) ----------
  const deleteMutation = useMutation({
    mutationFn: () => subcontractsApi.remove(subcontract.id),
    onSuccess: (data) => {
      // Web invalidates ['subcontracts']; mobile also refreshes the update form's subcontract
      // picker.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.list(organizationId, project.id),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.options(organizationId, project.id),
      });
      onNotice(data?.message || dictionary.masters.common.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error), true),
  });

  if (!canEdit && !canDelete) {
    return null;
  }

  return (
    <>
      <Menu
        visible={menuVisible}
        onDismiss={() => setMenuVisible(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            disabled={deleteMutation.isPending}
            onPress={() => setMenuVisible(true)}
          />
        }
      >
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={core.common.edit}
            onPress={() => {
              setMenuVisible(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={core.common.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => {
              setMenuVisible(false);
              setConfirmingDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {editOpen ? (
        <EditSubcontract
          subcontract={subcontract}
          project={project}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}

      {/* Web closes the confirmation, then deletes. */}
      <ConfirmDialog
        visible={confirmingDelete}
        title={core.common.confirmDelete}
        message={t.confirmDeleteText}
        confirmLabel={core.common.delete}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          setConfirmingDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}

type EditProps = {
  subcontract: Subcontract;
  project: Project;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Web EditSubContract: fetches the subcontract's details (GET /project-subcontract/{id}) and
// shows a progress bar until they arrive, then the form.
function EditSubcontract({ subcontract, project, onClose, onNotice }: EditProps) {
  const { authOrganization } = useAuth();
  const detailsQuery = useQuery({
    queryKey: projectKeys.subcontracts.detail(authOrganization?.organization.id, subcontract.id),
    queryFn: () => subcontractsApi.details(subcontract.id),
    // Web refetches each time the dialog opens.
    refetchOnMount: 'always',
  });

  if (detailsQuery.data && detailsQuery.isFetchedAfterMount) {
    return (
      <SubcontractForm
        project={project}
        subcontract={detailsQuery.data}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  return (
    <FullScreenDialog
      title={format(t.form.titles.edit, { no: subcontract.subcontractNo ?? '' })}
      closeLabel={core.common.cancel}
      onDismiss={onClose}
      loading={!detailsQuery.isError}
    >
      {detailsQuery.isError ? (
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}
