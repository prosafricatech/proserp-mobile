import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Appbar, Button, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import { storesApi } from '../../../../api/modules/procurement/stores/services';
import type { Store } from '../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import Notice, { type NoticeState } from '../shared/Notice';
import { storesKey } from '../shared/storeKeys';
import StoreForm from '../StoreForm';
import { useStoreProfile } from './StoreProfileProvider';
import SubStoreTreeRow, { type TreeRow } from './SubStoreTreeRow';

const t = dictionary.procurementExtra.stores.profile;

// The visible rows of the tree: a node's children show only while it is expanded.
const visibleRows = (store: Store, expanded: string[], depth = 0, isMain = true): TreeRow[] => [
  { store, depth, isMain },
  ...(expanded.includes(String(store.id))
    ? (store.children ?? []).flatMap((child) => visibleRows(child, expanded, depth + 1, false))
    : []),
];

// Port of live-repo stores/[store_id]/StoreProfileSidebar.jsx (tree + Expand all / Collapse
// all) and SubStoreTreeItemLabel.jsx (select, edit and delete a sub-store), shown as a
// full-screen sheet from the mobile store selector.
export default function SubStoreTree({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const {
    mainStore,
    activeStore,
    setActiveStore,
    storeArrays: { storeIds, selectOptions },
  } = useStoreProfile();
  const [expanded, setExpanded] = useState<string[]>([String(mainStore?.id)]);
  const [editing, setEditing] = useState<Store | null>(null);
  const [deleting, setDeleting] = useState<Store | null>(null);
  const [notice, setNotice] = useState<NoticeState>({ message: '' });

  const rows = useMemo(
    () => (mainStore ? visibleRows(mainStore, expanded) : []),
    [mainStore, expanded]
  );

  const toggle = (id: number) =>
    setExpanded((current) =>
      current.includes(String(id))
        ? current.filter((item) => item !== String(id))
        : [...current, String(id)]
    );

  // Web invalidates ['showStore'] only: the profile's store tree.
  const deleteStore = useMutation({
    mutationFn: (store: Store) => storesApi.remove(store.id),
    onSuccess: (data) => {
      setNotice({ message: data?.message ?? '' });
      void queryClient.invalidateQueries({
        queryKey: [...storesKey(authOrganization?.organization.id), 'show'],
      });
    },
    onError: (error) => setNotice({ message: getErrorMessage(error), isError: true }),
  });

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.BackAction onPress={onClose} />
            <Appbar.Content
              title={dictionary.procurement.forms.stores.selectionMobile.labels.subStoreSelect}
            />
          </Appbar.Header>
          <View style={styles.toolbar}>
            <Button onPress={() => setExpanded((prev) => (prev.length === 0 ? storeIds : []))}>
              {expanded.length === 0 ? t.expandAll : t.collapseAll}
            </Button>
          </View>
          <FlatList
            data={rows}
            keyExtractor={(row) => String(row.store.id)}
            renderItem={({ item }) => (
              <SubStoreTreeRow
                row={item}
                expanded={expanded.includes(String(item.store.id))}
                active={activeStore?.id === item.store.id}
                onToggle={() => toggle(item.store.id)}
                onSelect={() => {
                  setActiveStore(item.store);
                  onClose();
                }}
                onEdit={() => setEditing(item.store)}
                onDelete={() => setDeleting(item.store)}
              />
            )}
          />
        </SafeAreaView>
      </Modal>

      {editing ? (
        <StoreForm
          store={editing}
          parentOptions={selectOptions}
          onClose={() => setEditing(null)}
          onSaved={(message) => setNotice({ message })}
        />
      ) : null}

      <ConfirmDialog
        visible={!!deleting}
        title={format(t.deleteSubStoreTitle, { name: deleting?.name ?? '' })}
        message={t.deleteSubStoreContent}
        confirmLabel={dictionary.procurement.stores.list.actionsTitle.labels.delete}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteStore.mutate(deleting);
          setDeleting(null);
        }}
      />
      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice({ message: '' })}
      />
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  toolbar: { flexDirection: 'row', paddingHorizontal: 8, paddingVertical: 4 },
});
