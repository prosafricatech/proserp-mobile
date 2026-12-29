import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, Switch, Text } from 'react-native-paper';
import { SelectInput } from '../../../../../../components/form/SelectField';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import MultiSelect from '../../../../../../components/form/MultiSelect';
import type { BoundTo, TaskOption } from './budgetItemTypes';

const f = dictionary.accountsExtra.budgetForm.form;
const m = dictionary.accountsExtra.budgetForm.mobile;

// Web BudgetsForm filter states: the Bound To / Task filter (shared by every tab) and one
// multi-select per item tab.
export type BudgetFilters = {
  boundToOption: BoundTo;
  selectedItemable: TaskOption | null;
  selectedBoundTo: 'ProjectTask' | null;
  expenseIds: number[];
  productIds: number[];
  subTaskIds: number[];
};

export const NO_FILTERS: BudgetFilters = {
  boundToOption: '',
  selectedItemable: null,
  selectedBoundTo: null,
  expenseIds: [],
  productIds: [],
  subTaskIds: [],
};

// An expense, product or task that a listed line refers to.
export type FilterOption = { id: number; label: string };

// Web expenseFilterOptions / productFilterOptions / subTaskFilterOptions: each id once, with the
// first label found; a line without an id or a label adds nothing.
export function uniqueFilterOptions(
  entries: { id?: number | null; label?: string | null }[]
): FilterOption[] {
  const options = new Map<number, FilterOption>();
  entries.forEach(({ id, label }) => {
    if (id && label && !options.has(id)) options.set(id, { id, label });
  });
  return Array.from(options.values());
}

type Props = {
  filters: BudgetFilters;
  onChange: (filters: BudgetFilters) => void;
  show: boolean;
  onShowChange: (show: boolean) => void;
  hasSubcontractTab: boolean;
  tasks: TaskOption[];
  activeTab: number;
  subcontractTabIndex: number;
  expenseOptions: FilterOption[];
  productOptions: FilterOption[];
  subTaskOptions: FilterOption[];
};

const toMultiOptions = (options: FilterOption[]) =>
  options.map((option) => ({ value: option.id, label: option.label }));

// The "Optional Filters" panel of web BudgetsForm: a switch shows the filters that narrow the
// listed lines of the open tab (and the summary).
export default function BudgetFiltersPanel({
  filters,
  onChange,
  show,
  onShowChange,
  hasSubcontractTab,
  tasks,
  activeTab,
  subcontractTabIndex,
  expenseOptions,
  productOptions,
  subTaskOptions,
}: Props) {
  const { palette } = useAppTheme();
  const taskFilterEnabled = filters.boundToOption === 'Task';

  const selectTask = (task: TaskOption | null) =>
    onChange({
      ...filters,
      selectedItemable: task,
      selectedBoundTo: task && taskFilterEnabled ? 'ProjectTask' : null,
    });

  return (
    <View style={[styles.card, { borderColor: palette.divider }]}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>
            {f.labels.optionalFilters}
          </Text>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {f.labels.filtersHint}
          </Text>
        </View>
        <View style={styles.switch}>
          <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
            {f.labels.showFilters}
          </Text>
          <Switch
            value={show}
            onValueChange={onShowChange}
            accessibilityLabel={f.labels.showFilters}
          />
        </View>
      </View>

      {show ? (
        <View style={styles.fields}>
          {hasSubcontractTab ? (
            <>
              <SelectInput
                label={f.labels.filterBoundTo}
                options={[
                  { value: '', label: f.labels.all },
                  { value: 'Task', label: f.labels.task },
                ]}
                value={filters.boundToOption}
                onChange={(option) =>
                  onChange({
                    ...filters,
                    selectedItemable: null,
                    selectedBoundTo: null,
                    boundToOption: option.value === 'Task' ? 'Task' : '',
                  })
                }
              />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SelectInput
                    label={taskFilterEnabled ? f.labels.filterByTask : f.labels.selectBoundTo}
                    options={
                      taskFilterEnabled
                        ? tasks.map((task) => ({ value: String(task.id), label: task.label ?? '' }))
                        : []
                    }
                    value={filters.selectedItemable ? String(filters.selectedItemable.id) : ''}
                    disabled={!taskFilterEnabled}
                    onChange={(option) =>
                      selectTask(tasks.find((task) => String(task.id) === option.value) ?? null)
                    }
                  />
                </View>
                {filters.selectedItemable ? (
                  <IconButton
                    icon="close"
                    style={styles.sideButton}
                    accessibilityLabel={m.clear}
                    onPress={() => selectTask(null)}
                  />
                ) : null}
              </View>
            </>
          ) : null}

          {activeTab === 0 ? (
            <MultiSelect
              label={f.labels.filterByExpense}
              options={toMultiOptions(expenseOptions)}
              value={filters.expenseIds}
              onChange={(expenseIds) => onChange({ ...filters, expenseIds })}
            />
          ) : null}

          {activeTab === 1 ? (
            <MultiSelect
              label={f.labels.filterByProduct}
              options={toMultiOptions(productOptions)}
              value={filters.productIds}
              onChange={(productIds) => onChange({ ...filters, productIds })}
            />
          ) : null}

          {activeTab === subcontractTabIndex ? (
            <View>
              <MultiSelect
                label={f.labels.filterBySubTask}
                options={toMultiOptions(subTaskOptions)}
                value={filters.subTaskIds}
                onChange={(subTaskIds) => onChange({ ...filters, subTaskIds })}
              />
              <HelperText type="info" visible>
                {f.labels.notRequired}
              </HelperText>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold },
  switch: { alignItems: 'center' },
  fields: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  sideButton: { marginTop: 25 },
});
