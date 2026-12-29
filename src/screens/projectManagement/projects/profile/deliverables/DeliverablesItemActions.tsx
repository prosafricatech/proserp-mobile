// Port of live-repo projectManagement/projects/profile/deliverables/DeliverablesItemAction.jsx: the
// deliverable's actions menu, Edit (Projects:Edit) and Delete (Projects:Delete). Rendered in the
// tab (screen tree), so it reads the project here and hands it to the form.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { deliverablesApi } from '../../../../../api/modules/projectManagement/deliverables/services';
import type { Deliverable } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import DeliverablesForm from './DeliverablesForm';

const t = dictionary.projectManagement.deliverables;
const tips = dictionary.tooltips;

type Props = {
  deliverable: Deliverable;
  onNotice: (message: string) => void;
};

export default function DeliverablesItemActions({ deliverable, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { project, deliverableGroups } = useProjectProfile();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canEdit = checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.PROJECTS_DELETE);

  // ---------- Delete (web deleteDeliverable) ----------
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deliverablesApi.remove(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.deliverableGroups(organizationId, project.id),
      });
      onNotice(data?.message || t.mobile.deliverableDeleted);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.failedToDelete)),
  });

  // Web shows the menu button even with no entries; mobile hides an empty menu.
  if (!canEdit && !canDelete) {
    return null;
  }

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={tips.actions}
            disabled={deleteMutation.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={t.edit}
            onPress={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={t.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => {
              setMenuOpen(false);
              setConfirmDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {editOpen ? (
        <DeliverablesForm
          project={project}
          deliverableGroups={deliverableGroups}
          deliverable={deliverable}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDelete}
        message={t.confirmDeleteText}
        confirmLabel={t.delete}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate(deliverable.id);
        }}
      />
    </>
  );
}
