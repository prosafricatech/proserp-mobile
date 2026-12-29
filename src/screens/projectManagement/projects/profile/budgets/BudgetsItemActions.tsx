import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  budgetsApi,
  type BudgetListRow,
} from '../../../../../api/modules/accounts/budgets/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import AttachmentForm from '../../../../filesShelf/attachments/AttachmentForm';
import { budgetKeys } from './budgetQueries';
import BudgetsForm, { type BudgetProject } from './BudgetsForm';

const t = dictionary.accountsExtra.budgets;
const tips = dictionary.tooltips;

// Web EditBudget: load the budget with its items, then open the form on them (edit or duplicate).
function EditBudget({
  budget,
  isDuplicate,
  project,
  onClose,
  onNotice,
}: {
  budget: BudgetListRow;
  isDuplicate: boolean;
  project: BudgetProject | null;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const detailsQuery = useQuery({
    queryKey: budgetKeys.edit(authOrganization?.organization.id, budget.id),
    queryFn: () => budgetsApi.details(budget.id),
    // Web shows a skeleton while the budget is fetched, so the form always opens on fresh data:
    // refetch on every open, even within the app's default stale time.
    refetchOnMount: 'always',
  });

  if (!detailsQuery.isFetchedAfterMount || !detailsQuery.data) {
    return (
      <FullScreenDialog
        title={budget.name}
        closeLabel={t.common.close}
        onDismiss={onClose}
        loading={detailsQuery.isFetching}
      >
        {detailsQuery.isError ? (
          <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
        ) : null}
      </FullScreenDialog>
    );
  }

  // WEB-QUIRK: web's EditBudget doesn't pass isProjectBudget, so edit and duplicate use the
  // form's default (true) even from Accounts > Budgets, whose create button passes false.
  return (
    <BudgetsForm
      budget={detailsQuery.data}
      isDuplicate={isDuplicate}
      project={project}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}

type Props = {
  budget: BudgetListRow;
  // The open project (web BudgetsForm reads useProjectProfile()); none in Accounts > Budgets.
  project?: BudgetProject | null;
  onNotice: (message: string) => void;
};

// Port of live-repo projectManagement/projects/profile/budgets/BudgetsItemAction.jsx: attachments
// (read-only without Budgets:Edit), edit (Budgets:Edit), duplicate (Budgets:Create) and delete
// (Budgets:Delete).
export default function BudgetsItemActions({ budget, project = null, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [duplicateBudget, setDuplicateBudget] = useState(false);
  const [openAttachDialog, setOpenAttachDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canEdit = checkOrganizationPermission(PERMISSIONS.BUDGETS_EDIT);
  const attachmentsCount = budget.attachments_count ?? 0;

  // ---- Delete mutation ----
  const deleteBudgetMutation = useMutation({
    mutationFn: (id: number) => budgetsApi.remove(id),
    onSuccess: (data) => {
      // Web invalidates ['projectBudgets'] and ['budgets-list']; both lists live under this key.
      void queryClient.invalidateQueries({ queryKey: budgetKeys.list(organizationId) });
      onNotice(data?.message || t.mobile.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.mobile.deleteFailed)),
  });

  const openForm = (isDuplicate: boolean) => {
    setDuplicateBudget(isDuplicate);
    setOpenEditDialog(true);
  };

  return (
    <View style={styles.actions}>
      <View>
        <IconButton
          icon="paperclip"
          size={20}
          accessibilityLabel={tips.attachments}
          onPress={() => setOpenAttachDialog(true)}
        />
        {attachmentsCount > 0 ? (
          <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
            {attachmentsCount}
          </Badge>
        ) : null}
      </View>
      {canEdit ? (
        <IconButton
          icon="pencil-outline"
          size={20}
          iconColor={palette.primary}
          accessibilityLabel={tips.edit}
          onPress={() => openForm(false)}
        />
      ) : null}
      {checkOrganizationPermission(PERMISSIONS.BUDGETS_CREATE) ? (
        <IconButton
          icon="content-copy"
          size={20}
          iconColor={palette.primary}
          accessibilityLabel={tips.duplicate}
          onPress={() => openForm(true)}
        />
      ) : null}
      {checkOrganizationPermission(PERMISSIONS.BUDGETS_DELETE) ? (
        <IconButton
          icon="delete-outline"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.delete}
          disabled={deleteBudgetMutation.isPending}
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}

      {openEditDialog ? (
        <EditBudget
          budget={budget}
          isDuplicate={duplicateBudget}
          project={project}
          onClose={() => setOpenEditDialog(false)}
          onNotice={onNotice}
        />
      ) : null}

      <AttachmentForm
        visible={openAttachDialog}
        onDismiss={() => setOpenAttachDialog(false)}
        readOnly={!canEdit}
        attachmentable_type="budget"
        attachmentable_id={budget.id}
        attachment_name={t.attachmentName}
        attachment_sourceNo={budget.name}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDelete}
        message={t.confirmDeleteText}
        confirming={deleteBudgetMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteBudgetMutation.mutate(budget.id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
  badge: { position: 'absolute', top: 4, right: 4 },
});
