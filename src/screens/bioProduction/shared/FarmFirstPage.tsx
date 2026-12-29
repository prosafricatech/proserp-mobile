// Port of live-repo bioProduction/FarmFirstPage.tsx: a title, then the farm picker, and
// everything below appears only once a farm is chosen. The farm is the user's own to choose
// (the server already limits the list to their farms); with just one it is chosen for them, and
// the last one used is remembered per user (web localStorage bioFarm:{userId}, here AsyncStorage
// with the same key). The farm list is saved on the device, so the page also opens offline.
//
// Web hands the farm to the page through a context (useBioFarm / BioFarmProvider). Contexts do
// not reach Paper portals (dialogs, full-screen forms), so mobile passes it explicitly:
// `children` is called with the chosen farm, and forms receive it as a prop.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { BioFarm } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import { EmptyState, ErrorState, Loading } from '../../../components/common/ScreenState';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import BioSelect from './BioSelect';
import { isUnavailableOffline, useBioActiveFarms } from './bioReferenceQueries';

const t = dictionary.bioProduction.farmFirst;

const NO_FARMS: BioFarm[] = [];

const storageKey = (userId?: number | string) => `bioFarm:${userId ?? 'anonymous'}`;

type Props = {
  title: string;
  /** The page below the picker, given the chosen farm. */
  children: (farm: BioFarm) => React.ReactNode;
  /**
   * Opens on this farm instead of the remembered one, for example to fix a record saved
   * offline. A farm picked on the page wins over it; give the page a new `key` to start over.
   */
  requestedFarmId?: number | null;
};

export default function FarmFirstPage({ title, children, requestedFarmId }: Props) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const organizationId = authOrganization?.organization.id;
  const userId = authUser?.user?.id;

  const farmsQuery = useBioActiveFarms();
  const farms = farmsQuery.data ?? NO_FARMS;

  // The remembered farm, read through the query cache so a choice made on another page shows
  // at once. Reading the device needs no network.
  const rememberedKey = bioKeys.farms.remembered(organizationId, userId);
  const { data: rememberedId } = useQuery({
    queryKey: rememberedKey,
    queryFn: async () => {
      try {
        const value = await AsyncStorage.getItem(storageKey(userId));
        return value ? Number(value) : null;
      } catch {
        // Unreadable storage only means the choice is not remembered.
        return null;
      }
    },
    networkMode: 'always',
    staleTime: Infinity,
  });

  // The farm picked on this page; until then the requested farm, the remembered one, or the only
  // one (web picks once on load and keeps it).
  const [chosenId, setChosenId] = useState<number | null>(null);
  const listed = (id?: number | null) =>
    id != null && farms.some((farm) => farm.id === id) ? id : null;
  const farmId =
    chosenId ??
    listed(requestedFarmId) ??
    listed(rememberedId) ??
    (farms.length === 1 ? farms[0].id : null);
  const farm = farms.find((item) => item.id === farmId) ?? null;

  const choose = (value: string | number) => {
    const id = Number(value);
    setChosenId(id);
    queryClient.setQueryData(rememberedKey, id);
    AsyncStorage.setItem(storageKey(userId), String(id)).catch(() => {
      // Blocked storage only means the choice is not remembered.
    });
  };

  const body = () => {
    if (farm) return children(farm);
    if (isUnavailableOffline(farmsQuery)) {
      return <EmptyState message={dictionary.offline.notAvailableOffline} />;
    }
    if (farmsQuery.isError && !farmsQuery.data) {
      return <ErrorState error={farmsQuery.error} onRetry={() => farmsQuery.refetch()} />;
    }
    if (farmsQuery.isLoading) return <Loading />;
    return <EmptyState message={farms.length === 0 ? t.noFarms : t.choose} />;
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { borderBottomColor: palette.divider }]}>
        <Text
          variant="titleLarge"
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary }]}
        >
          {title}
        </Text>
        <BioSelect
          required
          label={t.label}
          loading={farmsQuery.isFetching}
          options={farms.map((item) => ({ value: item.id, label: item.name }))}
          value={farmId}
          onChange={choose}
        />
      </View>
      <View style={styles.flex}>{body()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontFamily: fonts.semiBold, marginBottom: 8 },
});
