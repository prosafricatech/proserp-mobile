import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Card,
  Dialog,
  Divider,
  HelperText,
  IconButton,
  Modal,
  Portal,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import {
  approvalChainsApi,
  type ApprovalChainItem,
} from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ChainFields, { type ChainDraft } from './ChainFields';
import LevelFields, {
  emptyLevel,
  validateLevel,
  type LevelDraft,
  type LevelErrors,
} from './LevelFields';

const t = dictionary.approvalChains;

type Props = {
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

const toItem = (level: LevelDraft): ApprovalChainItem => ({ ...level });
const toDraft = (item: ApprovalChainItem): LevelDraft => ({
  ...item,
  remarks: item.remarks ?? '',
});
const isDraftDirty = (draft: LevelDraft) =>
  !!draft.role_id ||
  !!draft.label ||
  !!draft.remarks ||
  draft.can_finalize !== 0 ||
  draft.can_override !== 0;
// A row being edited holds values that differ from its level (web dirtyFields).
const isEditChanged = (draft: LevelDraft, item: ApprovalChainItem) => {
  const original = toDraft(item);
  return (
    draft.role_id !== original.role_id ||
    draft.label !== original.label ||
    draft.remarks !== original.remarks ||
    draft.can_finalize !== original.can_finalize ||
    draft.can_override !== original.can_override
  );
};

// Port of live-repo masters/approvalChains/form/ApprovalChainForm.tsx with
// ApprovalChainsItemForm and ApprovalChainsItemRow.
export default function ApprovalChainForm({ onDismiss, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const [chain, setChain] = useState<ChainDraft>({
    process_type: '',
    cost_center_id: null,
    department_id: null,
    remarks: '',
  });
  const [processTypeError, setProcessTypeError] = useState('');
  const [serverError, setServerError] = useState<{ process_type?: string[] } | null>(null);
  const [items, setItems] = useState<ApprovalChainItem[]>([]);
  const [itemsError, setItemsError] = useState('');
  // The "Add Levels" form under the header, and an existing row being edited in place.
  const [draft, setDraft] = useState<LevelDraft>(emptyLevel);
  const [draftErrors, setDraftErrors] = useState<LevelErrors>({});
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<LevelDraft>(emptyLevel);
  const [editErrors, setEditErrors] = useState<LevelErrors>({});
  const [showWarning, setShowWarning] = useState(false);
  const editedItem = editingIndex !== null ? items[editingIndex] : undefined;
  const editChanged = !!editedItem && isEditChanged(editDraft, editedItem);

  const mutation = useMutation({
    mutationFn: (levels: ApprovalChainItem[]) => approvalChainsApi.add({ ...chain, levels }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['approvalChains', organizationId] });
      if (data?.message) onNotice(data.message);
      onDismiss();
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 400) {
        setServerError(
          (error.response.data as { validation_errors?: { process_type?: string[] } })
            ?.validation_errors ?? null
        );
      } else {
        onNotice(getErrorMessage(error));
      }
    },
  });

  const changeChain = (patch: Partial<ChainDraft>) => {
    setServerError(null);
    if (patch.process_type) setProcessTypeError('');
    setChain((current) => ({ ...current, ...patch }));
  };

  const addDraft = () => {
    const errors = validateLevel(draft);
    setDraftErrors(errors);
    if (Object.keys(errors).length) return;
    setItems([...items, toItem(draft)]);
    setItemsError('');
    setDraft(emptyLevel);
  };

  const saveEdit = () => {
    const errors = validateLevel(editDraft);
    setEditErrors(errors);
    if (Object.keys(errors).length || editingIndex === null) return;
    setItems((current) =>
      current.map((item, i) => (i === editingIndex ? toItem(editDraft) : item))
    );
    setEditingIndex(null);
  };

  const submit = () => {
    if (!chain.process_type) {
      setProcessTypeError(t.chainForm.processTypeRequired);
      return;
    }
    if (items.length === 0) {
      setItemsError(t.chainForm.itemsRequired);
      return;
    }
    // Web: the add form or a row being edited holds input that was not added.
    if (isDraftDirty(draft) || editChanged) {
      setShowWarning(true);
      return;
    }
    mutation.mutate(items);
  };

  // Web sets submitItemForm: the add form and the row being edited each apply their level, and
  // only the add form then submits the chain, with the list it held before. A row edit alone
  // is applied without a save, and an untouched add form stops it with "required" errors.
  // Deviation (user decision, 2026-12-23): mobile applies the forms that hold input and, when
  // they are all valid, saves the updated list once.
  const addAndSubmit = () => {
    setShowWarning(false);
    let next = items;
    let allValid = true;
    if (editChanged) {
      const errors = validateLevel(editDraft);
      setEditErrors(errors);
      if (Object.keys(errors).length) allValid = false;
      else {
        next = next.map((item, i) => (i === editingIndex ? toItem(editDraft) : item));
        setEditingIndex(null);
      }
    }
    if (isDraftDirty(draft)) {
      const errors = validateLevel(draft);
      setDraftErrors(errors);
      if (Object.keys(errors).length) allValid = false;
      else {
        next = [...next, toItem(draft)];
        setDraft(emptyLevel);
        setItemsError('');
      }
    }
    setItems(next);
    if (allValid) mutation.mutate(next);
  };
  const submitWithoutAdd = () => {
    setShowWarning(false);
    setDraft(emptyLevel);
    setDraftErrors({});
    mutation.mutate(items);
  };

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.chainForm.titleNew} />
            <Appbar.Action
              icon="close"
              accessibilityLabel={t.chainForm.cancel}
              onPress={onDismiss}
            />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <ChainFields value={chain} onChange={changeChain} processTypeError={processTypeError} />
            {serverError?.process_type ? (
              <HelperText type="error" style={styles.center}>
                {serverError.process_type[0]}
              </HelperText>
            ) : null}

            <Divider />
            <Text variant="titleSmall" style={styles.center}>
              {t.itemForm.title}
            </Text>
            <LevelFields
              value={draft}
              errors={draftErrors}
              onChange={(patch) => {
                setDraft((current) => ({ ...current, ...patch }));
                setDraftErrors({});
              }}
            />
            <Button mode="contained" icon="plus" style={styles.end} onPress={addDraft}>
              {t.itemForm.add}
            </Button>

            {itemsError && items.length < 1 ? (
              <HelperText type="error" visible>
                {itemsError}
              </HelperText>
            ) : null}

            {items.map((item, index) =>
              editingIndex === index ? (
                <Card key={index} mode="outlined" style={{ backgroundColor: palette.paper }}>
                  <Card.Content style={styles.item}>
                    <LevelFields
                      value={editDraft}
                      errors={editErrors}
                      onChange={(patch) => {
                        setEditDraft((current) => ({ ...current, ...patch }));
                        setEditErrors({});
                      }}
                    />
                    <View style={styles.rowEnd}>
                      <IconButton
                        icon="close-box"
                        iconColor={palette.success}
                        accessibilityLabel={t.tooltips.closeEdit}
                        onPress={() => setEditingIndex(null)}
                      />
                      <Button mode="contained" icon="check" onPress={saveEdit}>
                        {t.itemForm.done}
                      </Button>
                    </View>
                  </Card.Content>
                </Card>
              ) : (
                <Card key={index} mode="outlined" style={{ backgroundColor: palette.paper }}>
                  <Card.Content style={styles.itemRow}>
                    <View style={styles.flex}>
                      <Text style={styles.bold} accessibilityHint={t.tooltips.label}>
                        {`${index + 1}. ${item.label}`}
                      </Text>
                      <Text accessibilityHint={t.levelDialog.role}>{item.role?.name}</Text>
                      {item.remarks ? (
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {item.remarks}
                        </Text>
                      ) : null}
                    </View>
                    <IconButton
                      icon="pencil-outline"
                      size={20}
                      accessibilityLabel={t.tooltips.editItem}
                      onPress={() => {
                        setEditDraft(toDraft(item));
                        setEditErrors({});
                        setEditingIndex(index);
                      }}
                    />
                    <IconButton
                      icon="close-box"
                      iconColor={palette.error}
                      size={20}
                      accessibilityLabel={t.tooltips.removeItem}
                      onPress={() => {
                        setItems((current) => current.filter((_, i) => i !== index));
                        if (editingIndex !== null) setEditingIndex(null);
                      }}
                    />
                  </Card.Content>
                </Card>
              )
            )}
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={mutation.isPending}>
              {t.chainForm.cancel}
            </Button>
            <Button
              mode="contained"
              onPress={submit}
              loading={mutation.isPending}
              disabled={mutation.isPending}
            >
              {t.chainForm.submit}
            </Button>
          </View>
        </SafeAreaView>

        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <Dialog.Title>{t.chainForm.unsavedTitle}</Dialog.Title>
          <Dialog.Content>
            <Text>{t.chainForm.unsavedMessage}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.wrapActions}>
            <Button onPress={addAndSubmit}>{t.chainForm.addAndSubmit}</Button>
            <Button onPress={submitWithoutAdd} textColor={palette.secondary}>
              {t.chainForm.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: { textAlign: 'center' },
  end: { alignSelf: 'flex-end' },
  item: { gap: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  rowEnd: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  bold: { fontFamily: fonts.semiBold },
  wrapActions: { flexWrap: 'wrap' },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
