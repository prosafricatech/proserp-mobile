import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import BudgetsForm, { type BudgetProject } from './BudgetsForm';

const t = dictionary.accountsExtra.budgets;

type Props = {
  // Accounts > Budgets passes false; a project's budgets keep the default, as on web.
  isProjectBudget?: boolean;
  // The open project (web BudgetsForm reads useProjectProfile()); none in Accounts > Budgets.
  project?: BudgetProject | null;
  onNotice: (message: string) => void;
};

// Port of live-repo projectManagement/projects/profile/budgets/BudgetsActionTail.jsx: the add
// button (Budgets:Create) that opens the budget form.
export default function BudgetsActionTail({
  isProjectBudget = true,
  project = null,
  onNotice,
}: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.BUDGETS_CREATE)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={isProjectBudget ? t.addProjectBudget : t.addBudget}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <BudgetsForm
          onClose={() => setOpenDialog(false)}
          onNotice={onNotice}
          isProjectBudget={isProjectBudget}
          project={project}
        />
      ) : null}
    </>
  );
}
