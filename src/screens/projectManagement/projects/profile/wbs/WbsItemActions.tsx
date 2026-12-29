// Port of live-repo projectManagement/projects/profile/wbs/WBSItemAction.jsx: an activity's
// actions menu (edit with Projects:Edit; delete with Projects:Delete while the activity has no
// sub-activities and no tasks), or, inside the expanded card (isAccDetails), the "Add Sub
// Activity" button (Projects:Edit).
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import type { TimelineActivity } from '../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import WbsForm from './WbsForm';

const w = dictionary.projectManagement.wbs;
const m = w.mobile;
const tips = dictionary.tooltips;
const common = dictionary.masters.common;

type Props = {
  activity: TimelineActivity;
  // Web isAccDetails: the add sub-activity button of the expanded card instead of the menu.
  isAccDetails?: boolean;
  onNotice: (message: string) => void;
};

export default function WbsItemActions({ activity, isAccDetails = false, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { projectId } = useProjectProfile();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canEdit = checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT);
  // WEB-QUIRK: under a search in a parent card the activity carries only its matching tasks and
  // sub-activities (web passes the filtered copy), so delete can show for an activity whose
  // tasks were filtered out; the backend decides.
  const canDelete =
    checkOrganizationPermission(PERMISSIONS.PROJECTS_DELETE) &&
    !((activity.children?.length ?? 0) > 0 || (activity.tasks?.length ?? 0) > 0);

  // ---------- Delete mutation ----------
  const deleteMutation = useMutation({
    mutationFn: () => wbsApi.removeActivity(activity.id),
    onSuccess: (data) => {
      onNotice(data?.message || common.deleted);
      // Web invalidates ['projectTimelineActivities'] (every project); this project's is enough.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.timelineActivities(authOrganization?.organization.id, projectId),
      });
    },
    onError: (error) => onNotice(getErrorMessage(error, m.somethingWentWrong)),
  });

  const pick = (open: () => void) => {
    setMenuOpen(false);
    open();
  };

  return (
    <>
      {/* Web renders the menu even when it is empty; mobile hides an empty menu. */}
      {!isAccDetails && (canEdit || canDelete) ? (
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
          {canEdit ? (
            <Menu.Item
              leadingIcon="pencil-outline"
              title={w.common.edit}
              onPress={() => pick(() => setOpenEditDialog(true))}
            />
          ) : null}
          {canDelete ? (
            <Menu.Item
              // Web colours only the delete icon (DeleteOutlined color='error').
              leadingIcon={({ size }) => (
                <Icon source="delete-outline" size={size} color={palette.error} />
              )}
              title={w.common.delete}
              disabled={deleteMutation.isPending}
              onPress={() => pick(() => setConfirmDelete(true))}
            />
          ) : null}
        </Menu>
      ) : null}

      {isAccDetails && canEdit ? (
        <IconButton
          icon="playlist-check"
          iconColor={palette.primary}
          accessibilityLabel={tips.addSubActivity}
          onPress={() => setOpenDialog(true)}
        />
      ) : null}

      {openEditDialog ? (
        <WbsForm
          timelineActivity={activity}
          onClose={() => setOpenEditDialog(false)}
          onNotice={onNotice}
        />
      ) : null}
      {openDialog ? (
        <WbsForm
          parentActivity={activity}
          onClose={() => setOpenDialog(false)}
          onNotice={onNotice}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          visible
          title={w.common.confirmDelete}
          message={w.activity.confirmDeleteText}
          confirmLabel={w.common.delete}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            deleteMutation.mutate();
          }}
        />
      ) : null}
    </>
  );
}
