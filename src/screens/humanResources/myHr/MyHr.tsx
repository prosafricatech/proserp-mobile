import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Chip, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { initials } from '../../../navigation/AppDrawerContent';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import MyHrAccountStatement from './accountStatementTab/MyHrAccountStatement';
import MyHrContracts from './contractsTab/MyHrContracts';
import MyHrLeaves from './leavesTab/MyHrLeaves';
import MyHrLoans from './loansTab/MyHrLoans';
import MyHrNextOfKin from './nextOfKinTab/MyHrNextOfKin';
import MyHrPayslips from './payslipsTab/MyHrPayslips';
import MyHrProfile from './profileTab/MyHrProfile';
import { isNotLinkedError, useMyHrProfile } from './useMyHrProfile';

const t = dictionary.myHr.page;

type TabKey =
  'profile' | 'payslips' | 'leave' | 'contracts' | 'nextOfKins' | 'loans' | 'accountStatement';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'profile', label: t.tabs.profile },
  { key: 'payslips', label: t.tabs.payslips },
  { key: 'leave', label: t.tabs.leave },
  { key: 'contracts', label: t.tabs.contracts },
  { key: 'nextOfKins', label: t.tabs.nextOfKin },
  { key: 'loans', label: t.tabs.loans },
  { key: 'accountStatement', label: t.tabs.accountStatement },
];

// Port of live-repo humanResources/myHr/MyHr.tsx (opened from the Profile screen).
export default function MyHr() {
  const { palette } = useAppTheme();
  const { authUser } = useAuth();
  const user = authUser?.user;
  const [activeTab, setActiveTab] = useState<TabKey>('profile');
  const [dismissedError, setDismissedError] = useState<unknown>(null);

  // ---- Profile query (shared with the Profile screen's "My Hr" entry) ----
  const profileQuery = useMyHrProfile();
  const notLinked = isNotLinkedError(profileQuery.error);
  const errorMessage =
    profileQuery.error && profileQuery.error !== dismissedError
      ? getErrorMessage(profileQuery.error) || t.somethingWentWrong
      : null;

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.header}>
        <Avatar.Text
          size={56}
          label={initials(user?.name)}
          style={{ backgroundColor: palette.primary }}
        />
        <View style={styles.shrink}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{user?.name}</Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {user?.email}
          </Text>
        </View>
      </View>

      {notLinked ? (
        <View style={[styles.notLinked, { backgroundColor: palette.paper }]}>
          <Text style={{ color: palette.textPrimary }}>{t.notLinked}</Text>
        </View>
      ) : (
        <>
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabs}
            >
              {TABS.map((tab) => (
                <Chip
                  key={tab.key}
                  selected={activeTab === tab.key}
                  showSelectedCheck={false}
                  mode={activeTab === tab.key ? 'flat' : 'outlined'}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === tab.key }}
                  onPress={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </Chip>
              ))}
            </ScrollView>
          </View>

          <View style={styles.content}>
            {activeTab === 'profile' ? (
              <ScrollView contentContainerStyle={styles.profileContent}>
                <MyHrProfile profile={profileQuery.data} isLoading={profileQuery.isLoading} />
              </ScrollView>
            ) : null}
            {activeTab === 'payslips' ? <MyHrPayslips /> : null}
            {activeTab === 'leave' ? <MyHrLeaves /> : null}
            {activeTab === 'contracts' ? <MyHrContracts /> : null}
            {activeTab === 'nextOfKins' ? <MyHrNextOfKin /> : null}
            {activeTab === 'loans' ? <MyHrLoans /> : null}
            {activeTab === 'accountStatement' ? <MyHrAccountStatement /> : null}
          </View>
        </>
      )}

      <Snackbar
        visible={!!errorMessage && !notLinked}
        onDismiss={() => setDismissedError(profileQuery.error)}
        duration={4000}
      >
        {errorMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  shrink: { flexShrink: 1 },
  name: { fontFamily: fonts.bold, fontSize: 20 },
  notLinked: { margin: 16, padding: 24, borderRadius: 12 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  content: { flex: 1 },
  profileContent: { padding: 16, paddingBottom: 32 },
});
