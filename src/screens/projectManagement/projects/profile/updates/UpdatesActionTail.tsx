// Port of live-repo projectManagement/projects/profile/updates/UpdatesActionTail.jsx: the "Add
// Updates" button that opens a new project update form.
// WEB-QUIRK: no permission check: everyone who can open the project can add updates.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { Project, TimelineActivity } from '../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../i18n';
import UpdatesForm from './UpdatesForm';

type Props = {
  project: Project;
  timelineActivities: TimelineActivity[];
  onNotice: (message: string, isError?: boolean) => void;
};

export default function UpdatesActionTail({ project, timelineActivities, onNotice }: Props) {
  const [openForm, setOpenForm] = useState(false);

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addUpdates}
        onPress={() => setOpenForm(true)}
      />
      {openForm ? (
        <UpdatesForm
          project={project}
          timelineActivities={timelineActivities}
          onClose={() => setOpenForm(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
