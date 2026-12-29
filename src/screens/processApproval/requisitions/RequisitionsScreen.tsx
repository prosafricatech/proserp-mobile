import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Snackbar, Text } from 'react-native-paper';
import {
  requisitionsApi,
  type Requisition,
  type RequisitionsFilters,
} from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import MyRequisitionsToggle from './MyRequisitionsToggle';
import RequisitionsActionTail from './RequisitionsActionTail';
import RequisitionsListItem from './RequisitionsListItem';
import RequisitionsTypeSelector from './RequisitionsTypeSelector';
import RequisitionsWaitingForSelector from './RequisitionsWaitingForSelector';

type Props = DrawerScreenProps<DrawerParamList, 'Requisitions'>;

type CostCenter = { id: number; name: string };

// Port of live-repo src/components/processApproval/Requisitions.tsx.
// Web toolbar → mobile: My Requisitions + Type stay visible under the search bar;
// Waiting For, Cost Centers and From/To move into the filter sheet.
export default function RequisitionsScreen({ navigation, route }: Props) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { palette } = useAppTheme();
  const t = dictionary.processApproval;

  const organizationId = authOrganization?.organization.id;
  const costCenters: CostCenter[] = authOrganization?.costCenters ?? [];
  const multiCostCenters = costCenters.length > 1;
  const recordingStartDate = authOrganization?.organization.recording_start_date;

  // Web starts with every cost center of the user and no role, type or date filter.
  const defaultFilters = useMemo<RequisitionsFilters>(
    () => ({
      process_type: 'all',
      // Web leaves my_requisitions out until the toggle is used.
      my_requisitions: undefined,
      next_approval_role_id: null,
      cost_center_ids: (authOrganization?.costCenters ?? []).map(
        (costCenter: CostCenter) => costCenter.id
      ),
      from: null,
      to: null,
    }),
    [authOrganization]
  );
  const [filters, setFilters] = useState<RequisitionsFilters>(defaultFilters);

  if (
    !checkOrganizationPermission([
      PERMISSIONS.REQUISITIONS_READ,
      PERMISSIONS.REQUISITIONS_CREATE,
      PERMISSIONS.REQUISITIONS_EDIT,
    ])
  ) {
    return (
      <View style={styles.denied}>
        <Text>{t.noAccess}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ProsRqList<Requisition, RequisitionsFilters>
        title={t.requisitions}
        queryKey={['processApproval', organizationId, 'requisitions']}
        fetchPage={requisitionsApi.list}
        filters={filters}
        emptyFilters={defaultFilters}
        onFiltersChange={setFilters}
        pageSize={10}
        actionTail={<RequisitionsActionTail />}
        toolbar={
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.toolbar}
          >
            <MyRequisitionsToggle
              value={!!filters.my_requisitions}
              onChange={(my_requisitions) =>
                setFilters((current) => ({ ...current, my_requisitions }))
              }
            />
            <RequisitionsTypeSelector
              value={filters.process_type}
              onChange={(process_type) => setFilters((current) => ({ ...current, process_type }))}
            />
          </ScrollView>
        }
        filterContent={(draft, setDraft) => (
          <>
            <RequisitionsWaitingForSelector
              value={draft.next_approval_role_id}
              onChange={(next_approval_role_id) => setDraft({ ...draft, next_approval_role_id })}
            />

            {multiCostCenters ? (
              <View>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.costCenters}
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

            <DateTimeInput
              label={t.from}
              value={draft.from}
              minDate={recordingStartDate}
              clearLabel={t.clearDate}
              onChange={(from) => setDraft({ ...draft, from })}
            />
            <DateTimeInput
              label={t.to}
              value={draft.to}
              minDate={draft.from}
              clearLabel={t.clearDate}
              onChange={(to) => setDraft({ ...draft, to })}
            />
          </>
        )}
        renderItem={(requisition) => (
          <RequisitionsListItem
            requisition={requisition}
            onPress={() => navigation.navigate('RequisitionDetails', { id: requisition.id })}
          />
        )}
        keyExtractor={(requisition) => String(requisition.id)}
      />
      {/* Feedback from a screen that closed itself, e.g. a deleted requisition. */}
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
  toolbar: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
