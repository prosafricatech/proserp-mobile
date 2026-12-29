import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { DocumentStatus } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import RequisitionsWaitingForSelector from '../../processApproval/requisitions/RequisitionsWaitingForSelector';

const t = dictionary.projectManagement.core.documentFilters;
const statusLabels: Record<string, string> = t.statuses;

export const DOCUMENT_STATUSES: DocumentStatus[] = [
  'draft',
  'in_review',
  'returned',
  'rejected',
  'approved',
  'invoiced',
];

// Both documents belong to a project, so only project cost centers are offered.
const PROJECT_COST_CENTER_TYPES = ['Project'];

// Web DocumentFilters without showDates: the mobile filter sheet always shows the dates.
// Dates are ISO strings (DateTimeInput), sent as YYYY-MM-DD.
export type DocumentFilters = {
  statuses: DocumentStatus[];
  costCenters: CostCenterOption[];
  waitingFor: number | null;
  from: string | null;
  to: string | null;
};

export const EMPTY_DOCUMENT_FILTERS: DocumentFilters = {
  statuses: [],
  costCenters: [],
  waitingFor: null,
  from: null,
  to: null,
};

// What the list endpoints take: status and cost_center_ids comma-separated, dates as
// YYYY-MM-DD; undefined means no filter (axios leaves it out).
export const documentFiltersToQueryParams = (filters: DocumentFilters) => ({
  status: filters.statuses.length ? filters.statuses.join(',') : undefined,
  cost_center_ids: filters.costCenters.length
    ? filters.costCenters.map((costCenter) => costCenter.id).join(',')
    : undefined,
  next_approval_role_id: filters.waitingFor ?? undefined,
  from: filters.from ? dayjs(filters.from).format('YYYY-MM-DD') : undefined,
  to: filters.to ? dayjs(filters.to).format('YYYY-MM-DD') : undefined,
});

export type ProjectDocumentFiltersProps = {
  value: DocumentFilters;
  onChange: (filters: DocumentFilters) => void;
};

// Port of live-repo projectManagement/ProjectDocumentFilters.tsx: the status, waiting for,
// cost center and date filters of the org-wide Subcontract Certificates and Project Payment
// Claims lists. Render it in ProsRqList's filterContent (the filter sheet):
//   filterContent={(value, onChange) => <ProjectDocumentFilters value={value} onChange={onChange} />}
// and send documentFiltersToQueryParams(filters) with keyword / page / limit.
// Web tucks the dates behind a "Filter by dates" toggle in its toolbar; the sheet shows them
// directly. "Clear Filters" is the sheet's own button (pass EMPTY_DOCUMENT_FILTERS as
// emptyFilters).
export default function ProjectDocumentFilters({ value, onChange }: ProjectDocumentFiltersProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();

  // Offer the cost center filter once there is more than one project cost center.
  const multiCostCenters =
    (authOrganization?.costCenters ?? []).filter(
      (costCenter: CostCenterOption) => costCenter.type === 'Project'
    ).length > 1;

  const toggleStatus = (status: DocumentStatus) =>
    onChange({
      ...value,
      statuses: value.statuses.includes(status)
        ? value.statuses.filter((selected) => selected !== status)
        : [...value.statuses, status],
    });

  return (
    <View style={styles.filters}>
      <DateTimeInput
        label={t.from}
        value={value.from}
        maxDate={value.to}
        withTime={false}
        clearLabel={t.clearDate}
        onChange={(from) => onChange({ ...value, from })}
      />
      <DateTimeInput
        label={t.to}
        value={value.to}
        minDate={value.from}
        withTime={false}
        clearLabel={t.clearDate}
        onChange={(to) => onChange({ ...value, to })}
      />

      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{t.status}</Text>
        <View style={styles.chips} accessibilityRole="list">
          {DOCUMENT_STATUSES.map((status) => {
            const selected = value.statuses.includes(status);
            return (
              <Chip
                key={status}
                selected={selected}
                showSelectedCheck={false}
                mode={selected ? 'flat' : 'outlined'}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                onPress={() => toggleStatus(status)}
              >
                {statusLabels[status] ?? status}
              </Chip>
            );
          })}
        </View>
      </View>

      <RequisitionsWaitingForSelector
        value={value.waitingFor}
        onChange={(waitingFor) => onChange({ ...value, waitingFor })}
      />

      {multiCostCenters ? (
        <CostCenterMultiSelect
          label={t.costCenters}
          onlyTypes={PROJECT_COST_CENTER_TYPES}
          value={value.costCenters}
          onChange={(costCenters) => onChange({ ...value, costCenters })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
