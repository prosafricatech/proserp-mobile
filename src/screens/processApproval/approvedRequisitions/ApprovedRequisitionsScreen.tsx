import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Snackbar, Text } from 'react-native-paper';
import {
  approvedRequisitionsApi,
  type ApprovedRequisition,
  type ApprovedRequisitionsFilters,
  type FulfilmentStatus,
} from '../../../api/modules/processApproval/approvedRequisitions/services';
import type { RequisitionTypeFilter } from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import MyRequisitionsToggle from '../requisitions/MyRequisitionsToggle';
import RequisitionsTypeSelector from '../requisitions/RequisitionsTypeSelector';
import ApprovedRequisitionsListItem from './ApprovedRequisitionsListItem';

type Props = DrawerScreenProps<
  DrawerParamList,
  'ApprovedRequisitions' | 'ApprovedPurchases' | 'ApprovedPayments'
>;
type CostCenter = { id: number; name: string };

const t = dictionary.approvedRequisitions;
const pa = dictionary.processApproval;

// WEB-QUIRK: web seeds cost_center_ids with every cost center, but its selector effect resets
// them to [] on mount, so the list starts unfiltered by cost center.
const DEFAULT_FILTERS: ApprovedRequisitionsFilters = {
  process_type: 'all',
  cost_center_ids: [],
  from: null,
  to: null,
};

// Port of live-repo approvedRequisitions/ApprovedRequisitionsRqList.tsx. The ApprovedPurchases
// route is web procurement/approvedPurchases (processType 'purchase', no type selector) and the
// ApprovedPayments route is web accounts/approvedPayments (processType 'payment').
// My Requisitions + Type stay under the search bar; the status, cost-center and date filters
// move into the filter sheet.
export default function ApprovedRequisitionsScreen({ navigation, route }: Props) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { palette } = useAppTheme();
  const organizationId = authOrganization?.organization.id;
  const costCenters: CostCenter[] = authOrganization?.costCenters ?? [];
  const recordingStartDate = authOrganization?.organization.recording_start_date;
  const processType: RequisitionTypeFilter =
    route.name === 'ApprovedPurchases'
      ? 'purchase'
      : route.name === 'ApprovedPayments'
        ? 'payment'
        : 'all';
  const [filters, setFilters] = useState<ApprovedRequisitionsFilters>({
    ...DEFAULT_FILTERS,
    process_type: processType,
  });

  if (
    !checkOrganizationPermission([
      PERMISSIONS.REQUISITIONS_CREATE,
      PERMISSIONS.REQUISITIONS_READ,
      PERMISSIONS.ACCOUNTS_MASTERS_EDIT,
    ])
  ) {
    return (
      <View style={styles.denied}>
        <Text>{t.noAccess}</Text>
      </View>
    );
  }

  // Changing the type clears the status filter that no longer applies (web handleOnTypeChange).
  const changeType = (process_type: RequisitionTypeFilter) =>
    setFilters((current) => ({
      ...current,
      process_type,
      payment_status: ['payment', 'imprest'].includes(process_type)
        ? current.payment_status
        : undefined,
      order_status: process_type === 'purchase' ? current.order_status : undefined,
    }));

  const statusChips = (
    label: string,
    labels: [string, string, string],
    value: FulfilmentStatus | undefined,
    onChange: (value: FulfilmentStatus) => void
  ) => {
    const options: { value: FulfilmentStatus; label: string }[] = [
      { value: 'all', label: t.all },
      { value: 'none', label: labels[0] },
      { value: 'partial', label: labels[1] },
      { value: 'full', label: labels[2] },
    ];
    const current = value ?? 'all';
    return (
      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
        <View style={styles.chips}>
          {options.map((option) => (
            <Chip
              key={option.value}
              selected={current === option.value}
              mode={current === option.value ? 'flat' : 'outlined'}
              onPress={() => onChange(option.value)}
            >
              {option.label}
            </Chip>
          ))}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <ProsRqList<ApprovedRequisition, ApprovedRequisitionsFilters>
        title={t.title}
        queryKey={['processApproval', organizationId, 'approvedRequisitions', processType]}
        fetchPage={approvedRequisitionsApi.list}
        filters={filters}
        emptyFilters={{ ...DEFAULT_FILTERS, process_type: filters.process_type }}
        onFiltersChange={setFilters}
        pageSize={10}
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
            {processType === 'all' ? (
              <RequisitionsTypeSelector value={filters.process_type} onChange={changeType} />
            ) : null}
          </ScrollView>
        }
        filterContent={(draft, setDraft) => (
          <>
            {['payment', 'imprest'].includes(draft.process_type)
              ? statusChips(
                  t.paymentStatus,
                  [t.withoutPayments, t.partiallyPaid, t.fullyPaid],
                  draft.payment_status,
                  (payment_status) => setDraft({ ...draft, payment_status })
                )
              : null}
            {draft.process_type === 'purchase'
              ? statusChips(
                  t.orderStatus,
                  [t.notOrdered, t.partiallyOrdered, t.fullyOrdered],
                  draft.order_status,
                  (order_status) => setDraft({ ...draft, order_status })
                )
              : null}

            {costCenters.length > 1 ? (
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
        renderItem={(approved) => (
          <ApprovedRequisitionsListItem
            approved={approved}
            onPress={() => navigation.navigate('ApprovedRequisitionDetails', { approved })}
          />
        )}
        keyExtractor={(approved) => String(approved.id)}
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
  toolbar: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
