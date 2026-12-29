// Port of live-repo projectManagement/projectCategories/ProjectCategoryListItemAction.tsx: the
// row menu, Edit (ProjectCategoryForm) and Delete (behind a confirmation).
// WEB-QUIRK: web checks no permission for either action (not PROJECT_CATEGORIES_EDIT, not
// PROJECT_CATEGORIES_DELETE), so everyone who can open the page sees both; kept.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { projectCategoriesApi } from '../../../api/modules/projectManagement/projectCategories/services';
import type { ProjectCategory } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { projectKeys } from '../projectQueries';
import ProjectCategoryForm from './ProjectCategoryForm';

const core = dictionary.projectManagement.core;
const t = core.projectCategories;

type Props = {
  category: ProjectCategory;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function ProjectCategoryItemActions({ category, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ---------- delete (web projectCategoryServices.delete) ----------
  const deleteMutation = useMutation({
    mutationFn: () => projectCategoriesApi.remove(category.id),
    onSuccess: (data) => {
      onNotice(data?.message || dictionary.masters.common.deleted);
      void queryClient.invalidateQueries({
        queryKey: projectKeys.projectCategories.all(authOrganization?.organization.id),
      });
    },
    onError: (error) => onNotice(getErrorMessage(error, t.deleteFailed), true),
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
            disabled={deleteMutation.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={core.common.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={core.common.delete}
          titleStyle={{ color: palette.error }}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <ProjectCategoryForm
          category={category}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}

      {/* Web closes the confirmation, then deletes. */}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDeletionTitle}
        message={t.confirmDeletionText}
        confirmLabel={core.common.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}
