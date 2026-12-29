// Port of live-repo filesShelf/attachments/EditAttachment.tsx for the project's Attachments tab:
// rename a file (the name is required). Render it only while open; web keeps the dialog open
// when the update fails.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { HelperText, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  attachmentsApi,
  type Attachment,
} from '../../../../../api/modules/filesShelf/attachments/services';
import FormDialog from '../../../../../components/common/FormDialog';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.attachments;

type Props = {
  attachment: Attachment;
  // The tab's list key (attachmentsKey), refreshed after the rename.
  queryKey: readonly unknown[];
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function ProjectAttachmentEditForm({
  attachment,
  queryKey,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [name, setName] = useState(attachment.name);
  const [nameError, setNameError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- save (web updateAttachment) ----------
  const mutation = useMutation({
    mutationFn: attachmentsApi.update,
    onSuccess: (data) => {
      onNotice(data?.message || dictionary.masters.common.saved);
      void queryClient.invalidateQueries({ queryKey });
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.extra.updateFailed)),
  });

  const save = () => {
    if (!name.trim()) {
      setNameError(t.extra.nameRequired);
      return;
    }
    mutation.mutate({ id: attachment.id, name });
  };

  return (
    <FormDialog
      title={format(t.extra.edit, { name: attachment.name })}
      cancelLabel={t.extra.cancel}
      submitLabel={t.extra.save}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={save}
    >
      <TextInput
        mode="outlined"
        label={t.labels.name}
        value={name}
        error={!!nameError}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        style={{ backgroundColor: palette.paper }}
        onChangeText={(value) => {
          setName(value);
          setNameError('');
        }}
      />
      <HelperText type="error" visible={!!nameError}>
        {nameError}
      </HelperText>
    </FormDialog>
  );
}
