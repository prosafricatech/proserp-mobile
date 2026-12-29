// Port of live-repo projectManagement/projects/profile/deliverables/DeliverableGroupsListItem.jsx
// (DeliverableGroupsListItem): the Deliverables tab — a search over the top-level groups, the
// bulk import (Projects:Edit) and "New Deliverable Group" buttons, and the groups in position
// order, each one an expandable card. Reads useProjectProfile() in the screen tree; the dialogs
// get what they need as props (the Portal rule).

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { IconButton, Portal, Searchbar, Snackbar, Text } from 'react-native-paper';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import DeliverableGroupActionTail from './DeliverableGroupActionTail';
import DeliverableGroupCard from './DeliverableGroupCard';
import DeliverablesBulkImport from './DeliverablesBulkImport';
import { filterTopGroups, groupNode, normalizeQuery, sortByPosition } from './deliverableTree';

const t = dictionary.projectManagement.deliverables;
const tips = dictionary.tooltips;
const common = dictionary.masters.common;

// Web keeps the expanded groups in localStorage under this key: one map of group ids for every
// project, restored when the tab opens.
const EXPANDED_KEY = 'deliverableGroupsExpanded';

type ExpandedById = Record<string, boolean>;

export type DeliverableGroupsListProps = Record<string, never>;

export default function DeliverableGroupsList(props: DeliverableGroupsListProps) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { project, deliverableGroups } = useProjectProfile();
  // Web CurrencySelectProvider: the groups' contract sums are shown in the base currency.
  const currencies = useCurrencies();
  const baseCurrencyCode = currencies.find((currency) => currency.is_base === 1)?.code;
  const [expandedById, setExpandedById] = useState<ExpandedById>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const query = normalizeQuery(searchQuery);

  // ---------- expanded groups (web localStorage → AsyncStorage) ----------
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(EXPANDED_KEY)
      .then((stored) => {
        if (!active || !stored) return;
        const parsed: unknown = JSON.parse(stored);
        if (parsed && typeof parsed === 'object') {
          // A group toggled before the saved map arrived keeps the user's choice.
          setExpandedById((current) => ({ ...(parsed as ExpandedById), ...current }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const toggleGroup = (groupId: number) => {
    const next = { ...expandedById, [groupId]: !expandedById[groupId] };
    setExpandedById(next);
    AsyncStorage.setItem(EXPANDED_KEY, JSON.stringify(next)).catch(() => {});
  };

  // ---------- groups shown ----------
  // Web searches the top-level groups by name or description only, and orders them by position
  // (groups without one last).
  const nodes = useMemo(
    () => sortByPosition(filterTopGroups(deliverableGroups, query)).map(groupNode),
    [deliverableGroups, query]
  );
  const listState = useMemo(
    () => ({ expandedById, baseCurrencyCode }),
    [expandedById, baseCurrencyCode]
  );

  return (
    <View style={styles.screen}>
      <View style={styles.toolbar}>
        {deliverableGroups.length > 0 ? (
          <Searchbar
            placeholder={common.search}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.search, { backgroundColor: palette.paper }]}
          />
        ) : (
          <View style={styles.flex} />
        )}
        {checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT) ? (
          <IconButton
            icon="file-upload-outline"
            mode="outlined"
            accessibilityLabel={tips.bulkImportDeliverables}
            onPress={() => setBulkImportOpen(true)}
          />
        ) : null}
        <DeliverableGroupActionTail onNotice={setNotice} />
      </View>

      <FlatList
        data={nodes}
        keyExtractor={(node) => String(node.group.id)}
        extraData={listState}
        renderItem={({ item }) => (
          <DeliverableGroupCard
            node={item}
            expanded={expandedById[item.group.id] === true}
            onToggle={() => toggleGroup(item.group.id)}
            baseCurrencyCode={baseCurrencyCode}
            onNotice={setNotice}
          />
        )}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={[styles.alert, { borderColor: palette.info }]}>
            <Text style={{ color: palette.textPrimary }}>{t.groupNotFound}</Text>
          </View>
        }
      />

      {bulkImportOpen ? (
        <DeliverablesBulkImport project={project} onClose={() => setBulkImportOpen(false)} />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  search: { flex: 1 },
  list: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 24 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
});
