// Port of live-repo organizations/profile/users/{Users,UsersList}.tsx: the organization's users,
// searchable, 10 a page, with the invite button in the toolbar.
// OrganizationProfile.tsx renders this as the Users tab; it stays mounted after the user leaves
// the tab.
// Deviation: web's list / grid toggle is a layout switch; mobile shows one card per user that
// holds both views' content (see UserListItem).

import React, { useState } from 'react';
import {
  organizationUsersApi,
  type OrganizationProfileUser,
} from '../../../../api/modules/organizations/users/services';
import type { Organization } from '../../../../auth/types';
import ProsRqList from '../../../../components/list/ProsRqList';
import { orgProfileKeys } from '../orgProfileQueries';
import UserListItem from './UserListItem';
import UsersActionTail from './UsersActionTail';

export type UsersTabProps = {
  // The profile's organization (web useOrganizationProfile().organization), loaded.
  organization: Organization;
};

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

export default function UsersTab({ organization }: UsersTabProps) {
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  return (
    <ProsRqList<OrganizationProfileUser, Filters>
      // Web's list has no title, only the search and the action tail.
      title=""
      queryKey={orgProfileKeys.users.list(organization.id)}
      fetchPage={(params) => organizationUsersApi.list(organization.id, params)}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<UsersActionTail organization={organization} />}
      renderItem={(user) => <UserListItem user={user} organization={organization} />}
      keyExtractor={(user) => String(user.id)}
      // Web: itemsPerPage 10.
      pageSize={10}
    />
  );
}
