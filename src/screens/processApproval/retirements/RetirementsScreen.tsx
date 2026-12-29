import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Snackbar, Text } from 'react-native-paper';
import {
  retirementsApi,
  type Retirement,
  type RetirementsFilters,
} from '../../../api/modules/processApproval/retirements/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import RequisitionsWaitingForSelector from '../requisitions/RequisitionsWaitingForSelector';
import RetirementsListItem from './RetirementsListItem';

type Props = DrawerScreenProps<DrawerParamList, 'Retirements'>;

type CostCenter = { id: number; name: string };

// Port of live-repo processApproval/retirements/Retirements.tsx: search, Waiting For, Cost
// Centers (when the user has more than one) and From/To, all in the filter sheet.
export default function RetirementsScreen({ navigation, route }: Props) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { palette } = useAppTheme();
  const t = dictionary.retirements;
  const pa = dictionary.processApproval;

  const organizationId = authOrganization?.organization.id;
  const costCenters: CostCenter[] = authOrganization?.costCenters ?? [];
  const multiCostCenters = costCenters.length > 1;
  const recordingStartDate = authOrganization?.organization.recording_start_date;

  const defaultFilters = useMemo<RetirementsFilters>(
    () => ({
      next_approval_role_id: null,
      cost_center_ids: (authOrganization?.costCenters ?? []).map(
        (costCenter: CostCenter) => costCenter.id
      ),
      from: null,
      to: null,
    }),
    [authOrganization]
  );
  const [filters, setFilters] = useState<RetirementsFilters>(defaultFilters);

  if (!checkOrganizationPermission(PERMISSIONS.IMPREST_RETIREMENTS_READ)) {
    return (
      <View style={styles.denied}>
        <Text>{t.noAccess}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ProsRqList<Retirement, RetirementsFilters>
        title={t.title}
        queryKey={['processApproval', organizationId, 'retirements']}
        fetchPage={retirementsApi.list}
        filters={filters}
        emptyFilters={defaultFilters}
        onFiltersChange={setFilters}
        pageSize={10}
        filterContent={(draft, setDraft) => (
          <>
            {multiCostCenters ? (
              <View>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {pa.costCenters}
                </Text>
                <View style={styles.chips}>
                  {costCenters.map((costCenter) => {
                    const selected = draft.cost_center_ids.includes(costCenter.id);
                    return (
                      <Chip
                        key={costCenter.id}
                        selected={selected}
                        mode={selected ? 'flat' : 'outlined'}
                        onPress={() =>
                          setDraft({
                            ...draft,
                            cost_center_ids: selected
                              ? draft.cost_center_ids.filter((id) => id !== costCenter.id)
                              : [...draft.cost_center_ids, costCenter.id],
                          })
                        }
                      >
                        {costCenter.name}
                      </Chip>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <RequisitionsWaitingForSelector
              value={draft.next_approval_role_id}
              onChange={(next_approval_role_id) => setDraft({ ...draft, next_approval_role_id })}
            />

            <DateTimeInput
              label={pa.from}
              value={draft.from}
              minDate={recordingStartDate}
              clearLabel={pa.clearDate}
              onChange={(from) => setDraft({ ...draft, from })}
            />
            <DateTimeInput
              label={pa.to}
              value={draft.to}
              minDate={draft.from}
              clearLabel={pa.clearDate}
              onChange={(to) => setDraft({ ...draft, to })}
            />
          </>
        )}
        renderItem={(retirement) => (
          <RetirementsListItem
            retirement={retirement}
            onPress={() => navigation.navigate('RetirementDetails', { id: retirement.id })}
          />
        )}
        keyExtractor={(retirement) => String(retirement.id)}
      />
      <Snackbar
        visible={!!route.params?.notice}
        onDismiss={() => navigation.setParams({ notice: undefined })}
        duration={3000}
      >
        {route.params?.notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  denied: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
