import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  nextOfKinsApi,
  type NextOfKin,
} from '../../../../../api/modules/humanResources/nextOfKins/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../../components/common/FormDialog';
import { dictionary } from '../../../../../i18n';
import NextOfKinForm from './NextOfKinForm';

const t = dictionary.hr.nextOfKins;
const common = dictionary.hr.profileSectionsCommon;

// Web EditNextOfKin: load the record before showing the form.
function EditNextOfKin({
  nextOfKin,
  onDismiss,
  onSaved,
}: {
  nextOfKin: NextOfKin;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();

  // ---- Detail query ----
  const detail = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'employeeNextOfKins',
      'detail',
      nextOfKin.id,
    ],
    queryFn: () => nextOfKinsApi.show(nextOfKin.id),
  });

  if (detail.isFetching) {
    return (
      <FormDialog
        title={t.form.editTitle}
        cancelLabel={common.cancel}
        submitLabel={common.submit}
        loading
        onDismiss={onDismiss}
        onSubmit={() => undefined}
      >
        {null}
      </FormDialog>
    );
  }

  return (
    <NextOfKinForm nextOfKin={detail.data || nextOfKin} onDismiss={onDismiss} onSaved={onSaved} />
  );
}

// Port of live-repo employees/profile/nextOfKins/NextOfKinItemAction.tsx (no permission gates
// on web).
export default function NextOfKinItemActions({ nextOfKin }: { nextOfKin: NextOfKin }) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const listKey = ['humanResources', authOrganization?.organization.id, 'employeeNextOfKins'];

  // ---- Delete mutation ----
  const deleteMutation = useMutation({
    mutationFn: () => nextOfKinsApi.remove(nextOfKin.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listKey });
      setNotice(t.messages.deleted);
    },
    onError: (error) => setNotice(getErrorMessage(error, common.somethingWentWrong)),
  });

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.tooltips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={common.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={common.delete}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <EditNextOfKin
          nextOfKin={nextOfKin}
          onDismiss={() => {
            // Web invalidates the list whenever the edit dialog closes.
            setEditOpen(false);
            void queryClient.invalidateQueries({ queryKey: listKey });
          }}
          onSaved={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={common.confirmDelete}
        message={t.messages.deleteConfirm}
        confirmLabel={common.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
