import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import Notice from './shared/Notice';
import StoreForm from './StoreForm';

// Port of live-repo procurement/stores/StoreActionTail.tsx. Web shows the "New store" button
// to everyone who can open the list (no permission check), so mobile does too.
export default function StoreActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.procurement.stores.list.labels.newCreateLabel}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? <StoreForm onClose={() => setFormOpen(false)} onSaved={setNotice} /> : null}
      <Notice message={notice} onDismiss={() => setNotice('')} />
    </>
  );
}
