import React, { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Portal, Snackbar, Text } from 'react-native-paper';
import {
  userLedgersApi,
  type UserLedgerLink,
} from '../../../../api/modules/accounts/userLedgers/services';
import type { OrganizationUser } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import UsersSelector from '../../../../components/form/UsersSelector';
import ProsRqList from '../../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../../components/list/ProsRqList/types';
import { dictionary, language } from '../../../../i18n';
import { menuLabel } from '../../../../i18n/menu';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { userLedgersKey } from '../ledgerQueries';
import UserLedgerLinksActionTail from './UserLedgerLinksActionTail';
import UserLedgerUnlinkRowAction from './UserLedgerUnlinkRowAction';

const tips = dictionary.tooltips;
const u = dictionary.accountsExtra.ledgers.userLedgers;

type Filters = { user_id?: number };

// Web getUserLedgersList({ page, limit, keyword, user_id }).
const fetchPage = ({ keyword, page, limit, user_id }: ProsRqPageRequest<Filters>) =>
  userLedgersApi.list({ keyword, page, limit, user_id });

// One web list row: the user (name, email), the ledger, the link type and the unlink action.
const UserLedgerLinkItem = memo(function UserLedgerLinkItem({
  item,
  onNotice,
}: {
  item: UserLedgerLink;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text
            variant="titleMedium"
            numberOfLines={1}
            accessibilityLabel={`${tips.user}: ${item.user?.name ?? ''}`}
            style={{ color: palette.textPrimary }}
          >
            {item.user?.name}
          </Text>
          {item.user?.email ? (
            <Text variant="bodySmall" numberOfLines={1} style={{ color: palette.textSecondary }}>
              {item.user.email}
            </Text>
          ) : null}
          <Text
            numberOfLines={1}
            accessibilityLabel={`${tips.ledger}: ${item.ledger?.name ?? ''}`}
            style={{ color: palette.textPrimary }}
          >
            {item.ledger?.name}
          </Text>
          <Chip compact style={styles.chip}>
            {String(item.type).toUpperCase()}
          </Chip>
        </View>
        <UserLedgerUnlinkRowAction
          userLedgerId={item.id}
          userName={item.user?.name}
          ledgerName={item.ledger?.name}
          onNotice={onNotice}
        />
      </Card.Content>
    </Card>
  );
});

// Port of live-repo accounts/ledgers/userLedgers/UserLedgerLinksList.tsx: the user-ledger links,
// 10 per page, searchable and filtered by user, with the link action tail.
export default function UserLedgerLinksList() {
  const { authOrganization } = useAuth();
  const [selectedUser, setSelectedUser] = useState<OrganizationUser | null>(null);
  // The list shows the unlink snackbars (an unlinked row unmounts with its own).
  const [notice, setNotice] = useState('');
  const filters: Filters = { user_id: selectedUser ? Number(selectedUser.id) : undefined };

  return (
    <>
      <ProsRqList<UserLedgerLink, Filters>
        title={menuLabel('userLedgers', language)}
        queryKey={userLedgersKey(authOrganization?.organization.id)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={{}}
        onFiltersChange={() => undefined}
        pageSize={10}
        actionTail={<UserLedgerLinksActionTail />}
        toolbar={<UsersSelector label={u.user} value={selectedUser} onChange={setSelectedUser} />}
        renderItem={(item) => <UserLedgerLinkItem item={item} onNotice={setNotice} />}
        keyExtractor={(item) => String(item.id)}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
  chip: { alignSelf: 'flex-start' },
});
