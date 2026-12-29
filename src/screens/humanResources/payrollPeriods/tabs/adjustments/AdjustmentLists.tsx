// The five sub-tab tables of web PayrollPeriodAdjustmentsTab (renderAdjustmentsTable,
// renderOvertimeTable, renderAbsenceTable, renderLeaveEncashmentTable). Mobile: each row is a
// stacked card and the TableFooter totals become a summary card.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { InfoPanel } from './AdjustmentControls';
import {
  adjustmentTypeName,
  employeeLine,
  entryDate,
  matchesSearch,
  totalLabel,
  type AdjustmentEmployee,
  type AdjustmentKind,
  type DeletableKind,
  type PeriodAbsence,
  type PeriodAllowance,
  type PeriodDeduction,
  type PeriodLeaveEncashment,
  type PeriodOvertime,
} from './types';

const t = dictionary.hr.payrollPeriods;
const tab = t.adjustmentsTab;

// ---- One row card ----
type Figure = { label: string; value: string; hint?: string; muted?: boolean };

function EntryCard({
  employee,
  chip,
  figures,
  remarks,
  locked,
  onEdit,
  onDelete,
  deleteTooltip = t.common.delete,
}: {
  employee: AdjustmentEmployee;
  chip?: { label: string; color: string };
  figures: Figure[];
  remarks: string | null;
  locked: boolean;
  onEdit?: () => void;
  onDelete: () => void;
  deleteTooltip?: string;
}) {
  const { palette } = useAppTheme();
  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.cardContent}>
        <View style={styles.row}>
          <Text
            style={[styles.employee, { color: palette.textPrimary }]}
            numberOfLines={1}
            accessibilityLabel={`${tab.columns.employee}: ${employeeLine(employee)}`}
          >
            {employeeLine(employee)}
          </Text>
          {/* Web: tooltip "Period is locked" over disabled buttons. */}
          {onEdit ? (
            <IconButton
              icon="pencil-outline"
              size={20}
              iconColor={palette.primary}
              disabled={locked}
              accessibilityLabel={locked ? tab.tooltips.periodLocked : t.common.edit}
              onPress={onEdit}
            />
          ) : null}
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            disabled={locked}
            accessibilityLabel={locked ? tab.tooltips.periodLocked : deleteTooltip}
            onPress={onDelete}
          />
        </View>
        {chip ? (
          <Chip
            compact
            mode="outlined"
            style={[styles.chip, { borderColor: chip.color }]}
            textStyle={{ color: chip.color }}
            accessibilityLabel={`${tab.columns.type}: ${chip.label}`}
          >
            {chip.label}
          </Chip>
        ) : null}
        <View style={styles.figures}>
          {figures.map((figure) => (
            <View
              key={figure.label}
              style={styles.figure}
              accessibilityLabel={figure.hint ? `${figure.label}: ${figure.hint}` : undefined}
            >
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {figure.label}
              </Text>
              <Text
                style={[
                  styles.figureValue,
                  { color: figure.muted ? palette.textSecondary : palette.textPrimary },
                ]}
              >
                {figure.value}
              </Text>
            </View>
          ))}
        </View>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {`${t.common.remarks}: ${remarks || '-'}`}
        </Text>
      </Card.Content>
    </Card>
  );
}

function TotalCard({ label, figures }: { label: string; figures: Figure[] }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.total, { backgroundColor: palette.background, borderColor: palette.divider }]}
    >
      <Text style={[styles.totalLabel, { color: palette.textPrimary }]}>{label}</Text>
      {figures.map((figure) => (
        <Text key={figure.label} style={[styles.totalLabel, { color: palette.textPrimary }]}>
          {`${figure.label}: ${figure.value}`}
        </Text>
      ))}
    </View>
  );
}

const money = (value: number) => Number(value || 0).toLocaleString();

// ---- Allowances / Deductions ----
export function AdjustmentsList({
  kind,
  items: allItems,
  search,
  locked,
  onEdit,
  onDelete,
}: {
  kind: AdjustmentKind;
  items: (PeriodAllowance | PeriodDeduction)[];
  search: string;
  locked: boolean;
  onEdit: (item: PeriodAllowance | PeriodDeduction) => void;
  onDelete: (id: number, kind: DeletableKind) => void;
}) {
  const { palette } = useAppTheme();
  const isAllowance = kind === 'allowance';
  if (allItems.length === 0) {
    return <InfoPanel>{isAllowance ? tab.empty.noAllowances : tab.empty.noDeductions}</InfoPanel>;
  }
  const items = allItems.filter((item) =>
    matchesSearch(item.employee, [adjustmentTypeName(item, kind), item.remarks], search)
  );
  if (items.length === 0) {
    return (
      <InfoPanel>
        {(isAllowance ? tab.empty.noAllowancesMatch : tab.empty.noDeductionsMatch).replace(
          '{query}',
          search
        )}
      </InfoPanel>
    );
  }
  const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <EntryCard
          key={item.id}
          employee={item.employee}
          chip={{
            label: adjustmentTypeName(item, kind),
            color: isAllowance ? palette.success : palette.error,
          }}
          figures={[{ label: t.common.amount, value: item.amount.toLocaleString() }]}
          remarks={item.remarks}
          locked={locked}
          onEdit={() => onEdit(item)}
          onDelete={() => onDelete(item.id, kind)}
        />
      ))}
      <TotalCard
        label={totalLabel(items.length, allItems.length)}
        figures={[{ label: t.common.amount, value: total.toLocaleString() }]}
      />
    </View>
  );
}

// ---- Overtime ----
export function OvertimeList({
  items: allItems,
  search,
  locked,
  onEdit,
  onDelete,
}: {
  items: PeriodOvertime[];
  search: string;
  locked: boolean;
  onEdit: (item: PeriodOvertime) => void;
  onDelete: (id: number, kind: DeletableKind) => void;
}) {
  const { palette } = useAppTheme();
  if (allItems.length === 0) return <InfoPanel>{tab.empty.noOvertime}</InfoPanel>;
  const items = allItems.filter((item) =>
    matchesSearch(item.employee, [item.overtime_type?.name, item.remarks], search)
  );
  if (items.length === 0) {
    return <InfoPanel>{tab.empty.noOvertimeMatch.replace('{query}', search)}</InfoPanel>;
  }
  const totalHours = items.reduce((sum, item) => sum + Number(item.hours || 0), 0);
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <EntryCard
          key={item.id}
          employee={item.employee}
          chip={{
            label: item.overtime_type
              ? `${item.overtime_type.name} (${Number(item.overtime_type.multiplier).toFixed(2)}x)`
              : t.common.notAvailable,
            color: palette.info,
          }}
          figures={[
            { label: t.common.date, value: entryDate(item.date) },
            { label: tab.columns.hours, value: String(item.hours) },
          ]}
          remarks={item.remarks}
          locked={locked}
          onEdit={() => onEdit(item)}
          onDelete={() => onDelete(item.id, 'overtime')}
        />
      ))}
      <TotalCard
        label={totalLabel(items.length, allItems.length)}
        figures={[{ label: tab.columns.hours, value: totalHours.toLocaleString() }]}
      />
    </View>
  );
}

// ---- Absences ----
export function AbsenceList({
  items: allItems,
  search,
  locked,
  onEdit,
  onDelete,
}: {
  items: PeriodAbsence[];
  search: string;
  locked: boolean;
  onEdit: (item: PeriodAbsence) => void;
  onDelete: (id: number, kind: DeletableKind) => void;
}) {
  if (allItems.length === 0) return <InfoPanel>{tab.empty.noAbsences}</InfoPanel>;
  const items = allItems.filter((item) => matchesSearch(item.employee, [item.remarks], search));
  if (items.length === 0) {
    return <InfoPanel>{tab.empty.noAbsencesMatch.replace('{query}', search)}</InfoPanel>;
  }
  const totalHours = items.reduce((sum, item) => sum + Number(item.hours || 0), 0);
  const totalAmount = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const overridden = item.hourly_rate !== null;
        return (
          <EntryCard
            key={item.id}
            employee={item.employee}
            figures={[
              { label: t.common.date, value: entryDate(item.date) },
              { label: tab.columns.hours, value: String(item.hours) },
              {
                label: tab.columns.ratePerHour,
                value: overridden ? Number(item.hourly_rate).toLocaleString() : '—',
                // Web tooltip on the rate cell.
                hint: overridden ? tab.tooltips.overridden : tab.tooltips.derivedFromContract,
                muted: !overridden,
              },
              { label: t.common.amount, value: money(item.amount) },
            ]}
            remarks={item.remarks}
            locked={locked}
            onEdit={() => onEdit(item)}
            onDelete={() => onDelete(item.id, 'absence')}
          />
        );
      })}
      <TotalCard
        label={totalLabel(items.length, allItems.length)}
        figures={[
          { label: tab.columns.hours, value: totalHours.toLocaleString() },
          { label: t.common.amount, value: totalAmount.toLocaleString() },
        ]}
      />
    </View>
  );
}

// ---- Leave encashments (delete only; no edit on web) ----
export function LeaveEncashmentList({
  items: allItems,
  search,
  locked,
  onDelete,
}: {
  items: PeriodLeaveEncashment[];
  search: string;
  locked: boolean;
  onDelete: (id: number, kind: DeletableKind) => void;
}) {
  const { palette } = useAppTheme();
  if (allItems.length === 0) return <InfoPanel>{tab.empty.noLeaveEncashments}</InfoPanel>;
  const items = allItems.filter((item) =>
    matchesSearch(item.employee, [item.leave_type?.name, item.remarks], search)
  );
  if (items.length === 0) {
    return <InfoPanel>{tab.empty.noLeaveEncashmentsMatch.replace('{query}', search)}</InfoPanel>;
  }
  const totalDays = items.reduce((sum, item) => sum + Number(item.days_bought || 0), 0);
  const totalAmount = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <EntryCard
          key={item.id}
          employee={item.employee}
          chip={{ label: item.leave_type?.name || t.common.notAvailable, color: palette.success }}
          figures={[
            { label: tab.columns.daysBought, value: String(item.days_bought) },
            { label: t.common.amount, value: item.amount.toLocaleString() },
          ]}
          remarks={item.remarks}
          locked={locked}
          deleteTooltip={tab.tooltips.deleteRestores}
          onDelete={() => onDelete(item.id, 'leaveEncashment')}
        />
      ))}
      <TotalCard
        label={totalLabel(items.length, allItems.length)}
        figures={[
          { label: tab.columns.daysBought, value: totalDays.toLocaleString() },
          { label: t.common.amount, value: totalAmount.toLocaleString() },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { borderRadius: 12 },
  cardContent: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  employee: { flex: 1, fontFamily: fonts.semiBold },
  chip: { alignSelf: 'flex-start' },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  figure: { width: '50%', paddingRight: 8 },
  figureValue: { fontFamily: fonts.semiBold },
  total: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  totalLabel: { fontFamily: fonts.bold },
});
