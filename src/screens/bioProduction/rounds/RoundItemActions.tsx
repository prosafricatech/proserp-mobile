// Port of the row menu of live-repo bioProduction/rounds/RoundListItem.tsx: View, Edit (with the
// kind's edit permission; a cost record only for those who may see money, since it is edited
// from its rates and amounts) and Delete (with the kind's delete permission). Edit opens the
// kind's form (MeasurementForm, ActivityForm or RoundForm); Delete asks first, naming the
// payment a paid cost record loses with it, and lists the lines the server could not reverse.
// Edits and deletes always go to the server (only new records may wait on the device).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import type { BioFarm, RoundRecord } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useBioAccess } from '../shared/useBioAccess';
import ActivityForm from './ActivityForm';
import MeasurementForm from './MeasurementForm';
import RoundForm from './RoundForm';
import { recordDeleteKeys, refusedDeletes } from './roundSaves';

const text = dictionary.bioProduction.rounds;
const common = dictionary.bioProduction.common;
const masters = dictionary.masters.common;

type Props = {
  record: RoundRecord;
  farm: BioFarm;
  onView: () => void;
  onNotice: (message: string) => void;
};

export default function RoundItemActions({ record, farm, onView, onNotice }: Props) {
  const { palette } = useAppTheme();
  const access = useBioAccess();
  const allowed = access.records.kind(record.kind);
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // A cost record is edited from its rates and amounts, which are not sent to someone who may
  // not see money.
  const canEdit = allowed.edit && (record.kind !== 'cost' || access.finance);

  // ---- Delete ----
  const removal = useMutation({
    mutationFn: () => roundsApi.remove(record.id),
    onSuccess: (data) => {
      onNotice(data.message);
      recordDeleteKeys(organizationId, record.kind).forEach(
        (queryKey) => void queryClient.invalidateQueries({ queryKey })
      );
    },
    onError: (error) => {
      const refused = refusedDeletes(error);
      onNotice(
        refused
          ? `${text.messages.refusedRows}: ${refused
              .map((line) => `${line.unit ?? ''} ${line.batchNo}: ${line.message}`)
              .join('; ')}`
          : getErrorMessage(error, masters.failed)
      );
    },
  });

  const deleteMessage = record.paymentNo
    ? `${text.messages.deleteContent} ${format(text.messages.deletePaid, {
        paymentNo: record.paymentNo,
      })}`
    : text.messages.deleteContent;

  const closeEdit = () => setEditing(false);

  const editForm = () => {
    if (record.kind === 'measurement') {
      return <MeasurementForm farm={farm} item={record} onClose={closeEdit} onNotice={onNotice} />;
    }
    if (record.kind === 'activity') {
      return <ActivityForm farm={farm} item={record} onClose={closeEdit} onNotice={onNotice} />;
    }
    return (
      <RoundForm
        mode={record.kind}
        farm={farm}
        item={record}
        onClose={closeEdit}
        onNotice={onNotice}
      />
    );
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            style={styles.button}
            accessibilityLabel={common.actions}
            disabled={removal.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={text.messages.view}
          onPress={() => {
            setMenuOpen(false);
            onView();
          }}
        />
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={common.edit}
            onPress={() => {
              setMenuOpen(false);
              setEditing(true);
            }}
          />
        ) : null}
        {allowed.delete ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={common.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirmOpen(true);
            }}
          />
        ) : null}
      </Menu>

      {editing ? editForm() : null}

      <ConfirmDialog
        visible={confirmOpen}
        title={text.messages.deleteTitle}
        message={deleteMessage}
        confirmLabel={common.delete}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          removal.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
