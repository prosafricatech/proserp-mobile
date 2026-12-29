import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import OutletFormDialog from './OutletFormDialog';

// Port of live-repo pos/outlet/OutletActionTail.tsx: the "new outlet" button (web shows it to
// everyone who can open the page).
export default function OutletActionTail({ onNotice }: { onNotice: (message: string) => void }) {
  const [formOpen, setFormOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newOutlet}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <OutletFormDialog onClose={() => setFormOpen(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
