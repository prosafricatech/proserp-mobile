// Port of live-repo organizations/accessControlReports/AccessControlReports.tsx below its page gate
// (AccessControlReports.tsx): the title and subtitle, then the Roles & Permissions, Users vs Roles
// and Approval Chains tabs (web Tabs → a chip row). Like web, only the open tab is mounted: opening
// a tab asks the server for its report again, with its PDF closed and, on Users vs Roles, the
// contact details shown. The title, subtitle and tabs scroll with the open report.
// Online only: a report with nothing loaded says so offline instead of waiting.

import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Icon, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ApprovalChainsReport from './ApprovalChainsReport';
import RolesPermissionsReport from './RolesPermissionsReport';
import UsersRolesReport from './UsersRolesReport';

const t = dictionary.admin.accessControlReports;

type TabKey = 'rolesPermissions' | 'usersRoles' | 'approvalChains';

// Web tab order.
const TABS: TabKey[] = ['rolesPermissions', 'usersRoles', 'approvalChains'];

// Web icons: AdminPanelSettingsOutlined, GroupOutlined and RuleOutlined.
const TAB_ICONS: Record<TabKey, string> = {
  rolesPermissions: 'shield-account-outline',
  usersRoles: 'account-group-outline',
  approvalChains: 'format-list-checks',
};

export default function AccessControlReportsContent() {
  const { palette } = useAppTheme();
  const [tab, setTab] = useState<TabKey>('rolesPermissions');

  const header = (
    <View style={styles.header}>
      <Text
        variant="headlineSmall"
        accessibilityRole="header"
        style={[styles.title, { color: palette.textPrimary }]}
      >
        {t.title}
      </Text>
      <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
        {t.subtitle}
      </Text>

      {/* ---------- tab bar ---------- */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
      >
        {TABS.map((key) => {
          const selected = key === tab;
          const color = selected ? palette.primaryContrast : palette.primary;
          return (
            <Chip
              key={key}
              // Paper colours a named chip icon with the primary colour even on a selected
              // (primary) chip, so the icon is drawn here in the text's colour.
              icon={({ size }) => <Icon source={TAB_ICONS[key]} size={size} color={color} />}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              hitSlop={6}
              onPress={() => setTab(key)}
              selectedColor={selected ? palette.primaryContrast : undefined}
              style={selected ? { backgroundColor: palette.primary } : null}
            >
              {t.tabs[key]}
            </Chip>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {tab === 'rolesPermissions' ? (
        <RolesPermissionsReport header={header} />
      ) : tab === 'usersRoles' ? (
        <UsersRolesReport header={header} />
      ) : (
        <ApprovalChainsReport header={header} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { gap: 4 },
  title: { fontFamily: fonts.bold },
  tabs: { gap: 8, paddingVertical: 8 },
});
