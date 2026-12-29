import type { DrawerScreenProps } from '@react-navigation/drawer';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import { storesApi } from '../../../../api/modules/procurement/stores/services';
import { useAuth } from '../../../../auth/AuthProvider';
import AccessNotice from '../../../../components/common/AccessNotice';
import { ErrorState, Loading } from '../../../../components/common/ScreenState';
import { MODULES } from '../../../../constants/modules';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { dictionary } from '../../../../i18n';
import StoreProfileContent from './StoreProfileContent';
import StoreProfileHeader from './StoreProfileHeader';
import {
  StoreProfileProvider,
  storeProfileQueryKey,
  useStoreProfile,
} from './StoreProfileProvider';
import StoreSelectionForMobile from './StoreSelectionForMobile';

type Props = DrawerScreenProps<DrawerParamList, 'StoreProfile'>;

// Port of live-repo stores/[store_id]/StoreProfile.jsx. Web hides the sub-store sidebar below
// the lg breakpoint and shows StoreSelectionForMobile instead; mobile does the same, with the
// sidebar's tree (expand / collapse, edit and delete sub-stores) in the selector's sheet.
export function StoreProfile({ route }: Props) {
  const { organizationHasSubscribed } = useAuth();
  const { id } = route.params;

  // Web StoreProfileProvider shows UnsubscribedAccess once the store has loaded; mobile checks
  // first so an unsubscribed organization does not request the store at all.
  if (!organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={MODULES.PROCUREMENT_AND_SUPPLY}
      />
    );
  }

  return (
    <StoreProfileProvider key={id} id={id}>
      <StoreProfileBody id={id} />
    </StoreProfileProvider>
  );
}

function StoreProfileBody({ id }: { id: number }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { mainStore, isFetchingStore } = useStoreProfile();

  // Same query as the provider (shared cache); read here for its error state, which web never
  // handles (it keeps the progress bar on a failed request).
  const storeQuery = useQuery({
    queryKey: storeProfileQueryKey(authOrganization?.organization.id, id),
    queryFn: () => storesApi.show(id),
  });

  if (!mainStore) {
    return storeQuery.isError ? (
      <ErrorState error={storeQuery.error} onRetry={() => void storeQuery.refetch()} />
    ) : (
      <Loading />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* Web swaps the page for a LinearProgress while the store reloads; mobile keeps the
          open tab (and its scroll position) and shows the bar on top. */}
      <ProgressBar indeterminate visible={isFetchingStore} />
      <StoreProfileHeader />
      <StoreSelectionForMobile />
      <StoreProfileContent />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
