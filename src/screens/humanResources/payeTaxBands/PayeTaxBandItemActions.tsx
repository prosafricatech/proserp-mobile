import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  payeTaxBandsApi,
  type PayeTaxBand,
} from '../../../api/modules/humanResources/payeTaxBands/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FormDialog from '../../../components/common/FormDialog';
import { dictionary } from '../../../i18n';
import PayeTaxBandForm from './PayeTaxBandForm';

const t = dictionary.hr.payeTaxBands;

// Web EditPayeTaxBand: load the band before showing the form.
function EditPayeTaxBand({
  payeTaxBand,
  onDismiss,
  onSaved,
}: {
  payeTaxBand: PayeTaxBand;
  onDismiss: () => void;
  onSaved: (message: string) => void;
}) {
  const { authOrganization } = useAuth();
  const detail = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'payeTaxBands',
      'detail',
      payeTaxBand.id,
    ],
    queryFn: () => payeTaxBandsApi.show(payeTaxBand.id),
  });
  if (detail.isFetching) {
    return (
      <FormDialog
        title={t.form.titles.edit}
        cancelLabel={t.form.buttons.cancel}
        submitLabel={t.form.buttons.submit}
        loading
        onDismiss={onDismiss}
        onSubmit={() => undefined}
      >
        {null}
      </FormDialog>
    );
  }
  return (
    <PayeTaxBandForm
      payeTaxBand={detail.data || payeTaxBand}
      onDismiss={onDismiss}
      onSaved={onSaved}
    />
  );
}

// Port of live-repo PayeTaxBandItemAction (no permission gates on web).
export default function PayeTaxBandItemActions({ payeTaxBand }: { payeTaxBand: PayeTaxBand }) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const deleteMutation = useMutation({
    mutationFn: () => payeTaxBandsApi.remove(payeTaxBand.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'payeTaxBands'],
      });
      setNotice(t.actions.deleteSuccess);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.actions.somethingWrong)),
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
          title={t.actions.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={t.actions.delete}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>
      {editOpen ? (
        <EditPayeTaxBand
          payeTaxBand={payeTaxBand}
          onDismiss={() => setEditOpen(false)}
          onSaved={setNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.actions.confirmDeleteTitle}
        message={t.actions.confirmDeleteContent}
        confirmLabel={t.actions.delete}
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
