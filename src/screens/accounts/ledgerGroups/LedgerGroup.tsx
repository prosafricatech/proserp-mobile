import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Portal, Snackbar, Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import CreateLedgerGroup from './CreateLedgerGroup';
import LedgerGroupTree from './LedgerGroupTree';

// Port of live-repo accounts/ledgerGroups/LedgerGroup.tsx (route /accounts/ledger_groups): the
// create card (with AccountsMasters:Create) above the group tree. Web shows them side by side
// from the md breakpoint and stacked on phones.
export function LedgerGroup() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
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
  if (
    !checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_MASTERS_READ,
      PERMISSIONS.ACCOUNTS_MASTERS_CREATE,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return (
    <>
      <KeyboardAwareScrollView
        style={{ backgroundColor: palette.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {menuLabel('ledgerGroups', language)}
        </Text>
        {checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_CREATE) ? (
          <CreateLedgerGroup onNotice={setNotice} />
        ) : null}
        <LedgerGroupTree onNotice={setNotice} />
      </KeyboardAwareScrollView>

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  title: { fontFamily: fonts.bold },
});
