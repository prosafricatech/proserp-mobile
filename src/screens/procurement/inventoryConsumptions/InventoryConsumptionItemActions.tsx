import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  IconButton,
  Menu,
  Modal,
  Portal,
  ProgressBar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import {
  inventoryConsumptionsApi,
  type InventoryConsumptionRow,
} from '../../../api/modules/procurement/inventoryConsumptions/services';
import type { Store } from '../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import {
  isFromToday,
  useConsumptionKeys,
  useConsumptionNotice,
  useInvalidateConsumptions,
} from './consumptionShared';
import InventoryConsumptionDocument from './InventoryConsumptionDocument';
import InventoryConsumptionForm from './form/InventoryConsumptionForm';

const t = dictionary.procurementExtra.consumptionsReports.consumptions;
const f = dictionary.procurement.forms.inventoryConsumptions.form;
const tips = dictionary.tooltips;

type Dialog = 'view' | 'edit' | 'attachments' | null;

// Web ActionDialogContent for Edit: the consumption is fetched again (GET
// /inventory-consumptions/{id}) and the form opens once it is loaded.
function EditConsumption({
  inventoryConsumption,
  consumptionTab,
  activeStore,
  onClose,
  onSaved,
}: {
  inventoryConsumption: InventoryConsumptionRow;
  consumptionTab: boolean;
  activeStore: Store | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const keys = useConsumptionKeys();
  const detail = useQuery({
    queryKey: keys.detail(inventoryConsumption.id),
    queryFn: () => inventoryConsumptionsApi.show(inventoryConsumption.id),
  });

  if (detail.data) {
    return (
      <InventoryConsumptionForm
        consumption={detail.data}
        consumptionTab={consumptionTab}
        activeStore={activeStore}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
  }

  return (
    <Portal>
      <Modal
        visible
        dismissable={false}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={inventoryConsumption.consumptionNo} titleStyle={styles.title} />
          </Appbar.Header>
          {detail.isError ? (
            <Text style={[styles.error, { color: palette.error }]}>
              {getErrorMessage(detail.error, t.loadFailed)}
            </Text>
          ) : (
            <ProgressBar indeterminate color={palette.primary} />
          )}
          <View style={styles.flex} />
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" onPress={onClose}>
              {f.buttons.cancel}
            </Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptionItemAction.jsx: the
// row menu with View, Edit, Attachments and Delete.
export default function InventoryConsumptionItemActions({
  inventoryConsumption,
  consumptionTab = false,
  activeStore = null,
}: {
  inventoryConsumption: InventoryConsumptionRow;
  consumptionTab?: boolean;
  activeStore?: Store | null;
}) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const notify = useConsumptionNotice();
  const invalidateConsumptions = useInvalidateConsumptions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => inventoryConsumptionsApi.remove(inventoryConsumption.id),
    onSuccess: (data) => {
      invalidateConsumptions();
      notify({ message: data?.message || t.deleted });
    },
    onError: (error) =>
      notify({ message: getErrorMessage(error, t.somethingWentWrong), isError: true }),
  });

  // ---------- Menu rules ----------
  // WEB-QUIRK: web checks only the back-date rule here, not INVENTORY_CONSUMPTIONS_EDIT /
  // _DELETE; the backend decides the rest.
  const withinDateRule =
    checkOrganizationPermission(PERMISSIONS.INVENTORY_CONSUMPTIONS_BACKDATE) ||
    isFromToday(inventoryConsumption.consumption_date);
  // Consumptions raised by another process (a requisition issue, a project update) keep their
  // link: no inline editing, matching the backend's own block.
  const isEditable = inventoryConsumption.is_editable !== false;
  const canEdit = !consumptionTab && isEditable && withinDateRule;
  const canDelete = withinDateRule;

  const choose = (next: Dialog) => {
    setMenuOpen(false);
    setDialog(next);
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item leadingIcon="eye-outline" title={tips.view} onPress={() => choose('view')} />
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={tips.edit}
            onPress={() => choose('edit')}
          />
        ) : null}
        <Menu.Item
          leadingIcon="paperclip"
          title={tips.attachments}
          onPress={() => choose('attachments')}
        />
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={tips.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => {
              setMenuOpen(false);
              setConfirmDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {dialog === 'view' ? (
        <InventoryConsumptionDocument
          inventoryConsumption={inventoryConsumption}
          onDismiss={() => setDialog(null)}
        />
      ) : null}

      {dialog === 'edit' ? (
        <EditConsumption
          inventoryConsumption={inventoryConsumption}
          consumptionTab={consumptionTab}
          activeStore={activeStore}
          onClose={() => setDialog(null)}
          onSaved={(message) => notify({ message })}
        />
      ) : null}

      <AttachmentForm
        visible={dialog === 'attachments'}
        onDismiss={() => setDialog(null)}
        attachmentable_id={inventoryConsumption.id}
        attachmentable_type="inventory_consumption"
        attachment_name={t.attachmentName}
        attachment_sourceNo={inventoryConsumption.consumptionNo}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteTitle}
        message={t.deleteMessage}
        confirmLabel={tips.delete}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirm dialog before the request runs.
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold },
  error: { padding: 16 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 12,
    borderTopWidth: 1,
  },
});
