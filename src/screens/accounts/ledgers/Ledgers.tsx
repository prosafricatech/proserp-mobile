import React, { useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { ledgersApi, type LedgerListRow } from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { MODULES } from '../../../constants/modules';
import { dictionary, language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import { ledgersKey } from './ledgerQueries';
import LedgerActionTail from './list/LedgerActionTail';
import LedgerListItem from './list/LedgerListItem';

type Filters = Record<string, never>;

// Web getLedgers forwards only keyword, page and limit.
const fetchPage = ({ keyword, page, limit }: ProsRqPageRequest<Filters>) =>
  ledgersApi.list({ keyword, page, limit });

// Port of live-repo accounts/ledgers/Ledgers.tsx and list/LedgersList.tsx (route
// /accounts/ledgers): the searchable ledgers list, 10 per page, with the create/merge action
// tail. Web gates the page on the Accounts & Finance subscription only; the drawer entry
// carries the permission gate.
export function Ledgers() {
  const { authOrganization, organizationHasSubscribed } = useAuth();
  // The page shows the snackbars of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={MODULES.ACCOUNTS_AND_FINANCE}
      />
    );
  }

  return (
    <>
      <ProsRqList<LedgerListRow, Filters>
        title={menuLabel('ledgers', language)}
        queryKey={ledgersKey(authOrganization?.organization.id)}
        fetchPage={fetchPage}
        filters={{}}
        emptyFilters={{}}
        onFiltersChange={() => undefined}
        pageSize={10}
        actionTail={<LedgerActionTail onNotice={setNotice} />}
        renderItem={(ledger) => <LedgerListItem ledger={ledger} onNotice={setNotice} />}
        keyExtractor={(ledger) => String(ledger.id)}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
