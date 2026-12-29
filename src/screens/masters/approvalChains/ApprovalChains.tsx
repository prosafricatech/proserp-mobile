import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Snackbar, Text } from 'react-native-paper';
import {
  approvalChainsApi,
  type ApprovalChain,
  type ApprovalChainsFilters,
} from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ApprovalChainForm from './ApprovalChainForm';
import ApprovalChainsListItem from './ApprovalChainsListItem';
import ApprovalStatusSelector from './ApprovalStatusSelector';

const t = dictionary.approvalChains;
const DEFAULT_FILTERS: ApprovalChainsFilters = { status: 'Active' };

// Port of live-repo masters/approvalChains/ApprovalChains.tsx.
export function ApprovalChains() {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [filters, setFilters] = useState<ApprovalChainsFilters>(DEFAULT_FILTERS);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');

  if (
    !checkOrganizationPermission([
      PERMISSIONS.APPROVAL_CHAINS_READ,
      PERMISSIONS.APPROVAL_CHAINS_CREATE,
      PERMISSIONS.APPROVAL_CHAINS_EDIT,
      PERMISSIONS.APPROVAL_CHAINS_DEACTIVATE,
    ])
  ) {
    return (
      <View style={styles.denied}>
        <Text>{t.noAccess}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ProsRqList<ApprovalChain, ApprovalChainsFilters>
        title={t.title}
        queryKey={['approvalChains', organizationId, 'list']}
        fetchPage={approvalChainsApi.list}
        filters={filters}
        emptyFilters={DEFAULT_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        toolbar={
          <ApprovalStatusSelector
            value={filters.status}
            onChange={(status) => setFilters({ ...filters, status })}
          />
        }
        actionTail={
          checkOrganizationPermission(PERMISSIONS.APPROVAL_CHAINS_CREATE) ? (
            <IconButton
              icon="plus"
              mode="contained"
              accessibilityLabel={t.tooltips.newApprovalChain}
              onPress={() => setCreating(true)}
            />
          ) : null
        }
        renderItem={(chain) => (
          <ApprovalChainsListItem approvalChain={chain} onNotice={setNotice} />
        )}
        keyExtractor={(chain) => String(chain.id)}
      />
      {creating ? (
        <ApprovalChainForm onDismiss={() => setCreating(false)} onNotice={setNotice} />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  denied: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
