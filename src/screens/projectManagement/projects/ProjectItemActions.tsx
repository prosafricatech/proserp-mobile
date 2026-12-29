// Port of live-repo projectManagement/projects/ProjectListItemAction.tsx: the row menu. Web
// offers only Delete (PROJECTS_DELETE), behind a confirmation. Web shows an empty menu without
// that permission; mobile hides the menu button instead.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { projectsApi } from '../../../api/modules/projectManagement/projects/services';
import type { Project } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { projectKeys } from '../projectQueries';

const t = dictionary.projectManagement.core.projects;

type Props = {
  project: Project;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function ProjectItemActions({ project, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ---------- delete (web deleteProject) ----------
  const deleteMutation = useMutation({
    mutationFn: () => projectsApi.remove(project.id),
    onSuccess: (data) => {
      onNotice(data?.message || t.deleteSuccess);
      void queryClient.invalidateQueries({
        queryKey: projectKeys.projects.all(authOrganization?.organization.id),
      });
    },
    onError: (error) => onNotice(getErrorMessage(error, t.deleteFailed), true),
  });

  if (!checkOrganizationPermission(PERMISSIONS.PROJECTS_DELETE)) return null;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.tooltips.actions}
            disabled={deleteMutation.isPending}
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

      {/* Web closes the confirmation, then deletes. */}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDeletionTitle}
        message={t.confirmDeletionText}
        confirmLabel={t.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}
