import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import type { StoreGrn } from '../../../api/modules/procurement/grns/services';
import { dictionary } from '../../../i18n';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import GrnDocumentDialog from './GrnDocumentDialog';

const t = dictionary.procurementExtra.grns.list;
const tips = dictionary.tooltips;

// Port of live-repo procurement/grns/GrnsListItemAction.jsx: the View / Attach menu.
export default function GrnsListItemAction({ grn }: { grn: StoreGrn }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDocumentDialog, setOpenDocumentDialog] = useState(false);
  const [attachDialog, setAttachDialog] = useState(false);

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={t.view}
          onPress={() => {
            setMenuOpen(false);
            setOpenDocumentDialog(true);
          }}
        />
        <Menu.Item
          leadingIcon="paperclip"
          title={t.attach}
          onPress={() => {
            setMenuOpen(false);
            setAttachDialog(true);
          }}
        />
      </Menu>

      {openDocumentDialog ? (
        <GrnDocumentDialog
          grnId={grn.id}
          grnNo={grn.grnNo}
          onDismiss={() => setOpenDocumentDialog(false)}
        />
      ) : null}
      <AttachmentForm
        visible={attachDialog}
        onDismiss={() => setAttachDialog(false)}
        attachment_sourceNo={grn.grnNo}
        attachmentable_type="grn"
        attachment_name="Grn"
        attachmentable_id={grn.id}
      />
    </>
  );
}
