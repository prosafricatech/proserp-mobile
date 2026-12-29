import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, language } from '../../../i18n';
import { menuLabel } from '../../../i18n/menu';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { CounterProvider, useCounter } from './CounterProvider';
import CounterSalesActionTail from './CounterSalesActionTail';
import CounterSalesList from './CounterSalesList';
import CounterSelector from './CounterSelector';

const t = dictionary.posExtra.counter;

// The page body web renders inside CounterProvider: the title, the outlet/counter selector
// and the selected counter's sales.
function SalesCounterContent() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { activeCounter } = useCounter();

  // Web CounterSalesList toolbar: new sales only on a real counter (not "All").
  const canCreateSale =
    !!activeCounter &&
    activeCounter.id !== 'all' &&
    checkOrganizationPermission(PERMISSIONS.SALES_CREATE);

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.heading}>
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {menuLabel('salesCounter', language)}
        </Text>
        {canCreateSale ? <CounterSalesActionTail /> : null}
      </View>
      <CounterSelector />
      <CounterSalesList />
    </View>
  );
}

// Port of live-repo pos/counter/SalesCounter.tsx. The subscription and permission gates of
// web's CounterProvider render here, around the shared mobile CounterProvider.
export function SalesCounter() {
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();

  if (!checkOrganizationPermission(PERMISSIONS.SALES_READ)) {
    return <AccessNotice kind="unauthorized" strings={t.access} />;
  }

  if (!organizationHasSubscribed(MODULES.POINT_OF_SALE)) {
    return <AccessNotice kind="unsubscribed" strings={t.access} modules={MODULES.POINT_OF_SALE} />;
  }

  if (
    !checkOrganizationPermission([
      PERMISSIONS.SALES_CREATE,
      PERMISSIONS.SALES_READ,
      PERMISSIONS.SALES_EDIT,
      PERMISSIONS.SALES_COMPLETE,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={t.access} />;
  }

  return (
    <CounterProvider>
      <SalesCounterContent />
    </CounterProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  title: { fontFamily: fonts.bold, flexShrink: 1 },
});
