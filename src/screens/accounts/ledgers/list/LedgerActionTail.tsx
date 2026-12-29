import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import LedgerForm from '../forms/LedgerForm';
import LedgersMergeForm from './LedgersMergeForm';

const tips = dictionary.tooltips;

// Port of live-repo accounts/ledgers/list/LedgerActionTail.tsx. Below the lg breakpoint web shows
// a speed dial with labelled "Create Ledger" and "Ledgers Merge" actions; mobile uses a menu.
// WEB-QUIRK: neither action checks a permission on web, so neither does mobile.
export default function LedgerActionTail({ onNotice }: { onNotice: (message: string) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openForm, setOpenForm] = useState<'create' | 'merge' | null>(null);

  const open = (form: 'create' | 'merge') => {
    setMenuOpen(false);
    setOpenForm(form);
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="plus"
            mode="contained"
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item leadingIcon="plus" title={tips.createLedger} onPress={() => open('create')} />
        <Menu.Item
          leadingIcon="call-merge"
          title={tips.ledgersMerge}
          onPress={() => open('merge')}
        />
      </Menu>

      {openForm === 'create' ? (
        <LedgerForm onClose={() => setOpenForm(null)} onNotice={onNotice} />
      ) : null}
      {openForm === 'merge' ? (
        <LedgersMergeForm onClose={() => setOpenForm(null)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
