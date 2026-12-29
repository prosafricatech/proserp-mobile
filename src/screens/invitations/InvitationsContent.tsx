// Port of live-repo invitations/Invitations.tsx: the invitations the signed-in user has received,
// searchable and paged (10 a page, like web's JumboRqList), each with Accept and Decline. The
// screen sits on the root stack (Invitations.tsx), with and without a loaded organization, so
// nothing here needs one. Web's list / grid switch only changes the layout: each phone card shows
// every detail of web's grid card (InvitationListItem).
//
// Web's empty text ends with a link to the organizations page ("You can manage organizations
// here."); the empty state shows it as a text button under the message.

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Button, Portal, Snackbar } from 'react-native-paper';
import { invitationsApi, type Invitation } from '../../api/modules/invitations/services';
import { useAuth } from '../../auth/AuthProvider';
import ProsRqList from '../../components/list/ProsRqList';
import { dictionary } from '../../i18n';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import InvitationListItem from './InvitationListItem';
import { invitationKeys } from './invitationsQueries';

const t = dictionary.admin.invitations;

// Web has a search box only, no filters.
type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function InvitationsContent() {
  const { authUser } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  // The rows' messages show here, so a message stays when its invitation leaves the list.
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<Invitation, Filters>
        title=""
        queryKey={invitationKeys.list(authUser?.user?.id)}
        // invitationsApi.list is the page adapter: it unwraps the paginator nested under
        // `invitations`.
        fetchPage={invitationsApi.list}
        filters={NO_FILTERS}
        emptyFilters={NO_FILTERS}
        onFiltersChange={() => undefined}
        renderItem={(organization) => (
          <InvitationListItem organization={organization} onNotice={setNotice} />
        )}
        keyExtractor={(organization) => String(organization.id)}
        pageSize={10}
        emptyMessage={t.empty}
        emptyContent={
          // Both root stacks register Organizations; popTo goes back to it when it is open below.
          <Button mode="text" onPress={() => navigation.popTo('Organizations')}>
            {t.manageOrganizations}
          </Button>
        }
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
