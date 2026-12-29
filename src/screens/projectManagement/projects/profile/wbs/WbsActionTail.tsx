// Port of live-repo projectManagement/projects/profile/wbs/WBSActionTail.jsx: the "New Timeline
// Activity" button (Projects:Edit) and its form. Web's "Clone WBS From Another Project" button is
// commented out and its BFF route does not exist, so it is not ported.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import WbsForm from './WbsForm';

const tips = dictionary.tooltips;

export default function WbsActionTail({ onNotice }: { onNotice: (message: string) => void }) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="playlist-plus"
        mode="outlined"
        iconColor={palette.primary}
        accessibilityLabel={tips.newTimelineActivity}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? <WbsForm onClose={() => setOpenDialog(false)} onNotice={onNotice} /> : null}
    </>
  );
}
