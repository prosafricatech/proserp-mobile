// Port of live-repo organizations/profile/{OrganizationProfile,OrganizationProfileProvider,
// ProfileTabs}.tsx (route /organizations/profile/[id]) and the redirect in header/Header.tsx:
// the organization's details, its header, then the Users, Roles and Subscriptions tabs.
// Owner: scaffold (S0). The header and each tab are their slices' files; they get the
// organization as a prop (web reads it from the profile context).

import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Icon } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { organizationsApi } from '../../../api/modules/organizations/services';
import { useAuth } from '../../../auth/AuthProvider';
import type { Organization } from '../../../auth/types';
import { EmptyState, Loading } from '../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';
import OrganizationProfileHeader from './OrganizationProfileHeader';
import { orgProfileKeys } from './orgProfileQueries';
import RolesTab from './roles/RolesTab';
import SubscriptionsTab from './subscriptions/SubscriptionsTab';
import UsersTab from './users/UsersTab';

const t = dictionary.organizationProfile.common;

type Props = NativeStackScreenProps<RootStackParamList, 'OrganizationProfile'>;

type TabKey = 'users' | 'roles' | 'subscriptions';

// Web tab order.
const TABS: TabKey[] = ['users', 'roles', 'subscriptions'];

// Web icons: Person3Outlined, AdminPanelSettingsOutlined and PaymentOutlined.
const TAB_ICONS: Record<TabKey, string> = {
  users: 'account-outline',
  roles: 'shield-account-outline',
  subscriptions: 'credit-card-outline',
};

// Ids arrive as numbers or strings; compare them as strings.
const sameId = (a?: string | number | null, b?: string | number | null) =>
  a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

export function OrganizationProfile({ navigation, route }: Props) {
  const { organizationId } = route.params;
  const { authOrganization, checkOrganizationPermission } = useAuth();

  // Web Header.tsx sends everyone else to the dashboard: the profile is only for the loaded
  // organization, and needs ORGANIZATION_PROFILE.
  // Deviation: web loads the organization first and checks afterwards; mobile checks the
  // route's id first and loads nothing for another organization.
  const allowed =
    sameId(organizationId, authOrganization?.organization?.id) &&
    checkOrganizationPermission(PERMISSIONS.ORGANIZATION_PROFILE);

  // Only while the profile is on screen: switching organizations from a screen above it does
  // not move the user; coming back to the profile then leaves for the dashboard.
  useFocusEffect(
    useCallback(() => {
      if (!allowed) navigation.popTo('App', { screen: 'Dashboard' });
    }, [allowed, navigation])
  );

  if (!allowed) return null;

  return (
    <OrganizationProfileContent
      key={organizationId}
      organizationId={organizationId}
      navigation={navigation}
    />
  );
}

function OrganizationProfileContent({
  organizationId,
  navigation,
}: {
  organizationId: string;
  navigation: Props['navigation'];
}) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization, checkOrganizationPermission } = useAuth();
  const [selectedTab, setSelectedTab] = useState<TabKey | null>(null);
  // Tabs opened so far, kept mounted (see TabPanel).
  const [visitedTabs, setVisitedTabs] = useState<TabKey[]>([]);

  // ---------- organization ----------
  // Web OrganizationProfileProvider: GET /organizations/{id}. The organization form refreshes
  // this key after an edit.
  const details = useQuery({
    queryKey: orgProfileKeys.details(organizationId),
    queryFn: () => organizationsApi.details(organizationId),
  });
  const organization = details.data;

  // Web sets the browser tab's title to the organization's name.
  useLayoutEffect(() => {
    if (organization?.name) navigation.setOptions({ title: organization.name });
  }, [navigation, organization?.name]);

  if (isUnavailableOffline(details)) {
    return <EmptyState message={dictionary.offline.notAvailableOffline} />;
  }

  if (details.isPending) return <Loading />;

  if (!organization) {
    // Web: the server's message, or "Failed to load organization".
    return (
      <EmptyState message={getErrorMessage(details.error, t.loadError)}>
        <Button mode="contained" onPress={() => details.refetch()}>
          {dictionary.shell.retry}
        </Button>
      </EmptyState>
    );
  }

  // ---------- tabs ----------
  // Web ProfileTabs: Users with USERS_INVITE or USERS_MANAGE; Roles for the loaded
  // organization with ROLES_ADD or ROLES_UPDATE; Subscriptions with SUBSCRIPTIONS_MANAGE.
  // WEB-QUIRK: web also shows Subscriptions to the users with id 2 and 3, whatever their
  // permissions; kept.
  const userId = Number(authUser?.user?.id);
  const isAuthOrganization = sameId(authOrganization?.organization?.id, organization.id);
  const tabVisible: Record<TabKey, boolean> = {
    users: checkOrganizationPermission([PERMISSIONS.USERS_INVITE, PERMISSIONS.USERS_MANAGE]),
    roles:
      isAuthOrganization &&
      checkOrganizationPermission([PERMISSIONS.ROLES_ADD, PERMISSIONS.ROLES_UPDATE]),
    subscriptions:
      userId === 2 ||
      userId === 3 ||
      checkOrganizationPermission([PERMISSIONS.SUBSCRIPTIONS_MANAGE]),
  };
  const visibleTabs = TABS.filter((tab) => tabVisible[tab]);

  // Web opens the first tab. Mobile keeps the picked tab while it stays visible.
  const activeTab = selectedTab && visibleTabs.includes(selectedTab) ? selectedTab : visibleTabs[0];
  const mountedTabs = visibleTabs.filter((tab) => tab === activeTab || visitedTabs.includes(tab));

  const selectTab = (tab: TabKey) => {
    setSelectedTab(tab);
    // The tab being left stays mounted too (the first tab opens without being picked).
    setVisitedTabs((current) =>
      TABS.filter((key) => key === tab || key === activeTab || current.includes(key))
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* ---------- header ---------- */}
      <OrganizationProfileHeader organization={organization} />

      {/* ---------- tab bar ---------- */}
      {visibleTabs.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
          accessibilityRole="tablist"
          style={styles.tabBar}
        >
          {visibleTabs.map((tab) => {
            const selected = tab === activeTab;
            const color = selected ? palette.primaryContrast : palette.primary;
            return (
              <Chip
                key={tab}
                // Paper colours a named chip icon with the primary colour even on a selected
                // (primary) chip, so the icon is drawn here in the text's colour.
                icon={({ size }) => <Icon source={TAB_ICONS[tab]} size={size} color={color} />}
                selected={selected}
                showSelectedCheck={false}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                hitSlop={6}
                onPress={() => selectTab(tab)}
                selectedColor={selected ? palette.primaryContrast : undefined}
                style={selected ? { backgroundColor: palette.primary } : null}
              >
                {t.tabslabel[tab]}
              </Chip>
            );
          })}
        </ScrollView>
      ) : null}

      {/* ---------- tab content ---------- */}
      {/* The tabs hold FlatLists: they sit in a flex View, never inside a ScrollView. */}
      <View style={styles.flex}>
        {mountedTabs.map((tab) => (
          <TabPanel key={tab} visible={tab === activeTab}>
            {tabContent(tab, organization)}
          </TabPanel>
        ))}
      </View>
    </View>
  );
}

function tabContent(tab: TabKey, organization: Organization) {
  switch (tab) {
    case 'roles':
      return <RolesTab organization={organization} />;
    case 'subscriptions':
      return <SubscriptionsTab />;
    default:
      return <UsersTab organization={organization} />;
  }
}

// Mobile: a tab the user has opened stays mounted when they switch away (web renders only the
// open tab), so its list keeps its data, scroll position and pages. Like React Navigation's
// ResourceSavingView (and ProjectProfile), a hidden tab keeps its size but moves off screen,
// and ignores touches and screen readers.
function TabPanel({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.panel]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <View collapsable={false} style={visible ? styles.flex : styles.offscreen}>
        {children}
      </View>
    </View>
  );
}

// How far a hidden tab moves (React Navigation's ResourceSavingView uses the same offset).
const OFFSCREEN = 30000;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  panel: { overflow: 'hidden' },
  offscreen: { flex: 1, top: OFFSCREEN },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
});
