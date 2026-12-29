// Port of live-repo production/batches/form/otherExpenses/OtherExpenses.jsx, with the rows web's
// batch forms list under it: the Other expenses tab.
// - "Manually Add Expenses" off (web's start): From / To (within the batch dates) and Fetch, which
//   lists the work center's payments and journal vouchers of those dates
//   (productionBatchesApi.expensesManifest, read fresh each time). Ticking one adds it with
//   quantity 1 and its amount as the rate; "Check All" adds every one listed.
// - "Manually Add Expenses" on: the line form (OtherExpensesItemForm).
// From and To follow the batch's start and end date when those change, as on web.
// Mobile: a failed Fetch shows the error (web waits forever).

import { onlineManager, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Checkbox, ProgressBar, Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import { productionBatchesApi } from '../../../../../api/modules/manufacturing/productionBatches/services';
import type {
  BatchLedgerExpense,
  ExpensesManifestParams,
  ExpensesManifestRow,
  WorkCenter,
} from '../../../../../api/modules/manufacturing/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import InlineAlert from '../../../../../components/common/InlineAlert';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { mfgKeys } from '../../../manufacturingQueries';
import { currencyAmount, type ProductionDates, type TrackLineForm } from '../batchForm';
import OtherExpensesItemForm from './OtherExpensesItemForm';
import OtherExpensesItemRow from './OtherExpensesItemRow';

const t = dictionary.manufacturing.batches;
const v = t.validation;
const tips = dictionary.tooltips;

type FetchValues = { from: string | null; to: string | null };
type FetchErrors = Partial<Record<keyof FetchValues, string>>;

// Web's From / To rules: From from the start date on, To up to the end date and from From on.
const fetchSchema = (dates: ProductionDates) =>
  yup.object({
    from: yup
      .string()
      .required(v.fromDateRequired)
      .typeError(v.fromDateRequired)
      .test(
        'is-after-start',
        v.fromBeforeStart,
        (value) => !dates.start_date || !value || !dayjs(value).isBefore(dayjs(dates.start_date))
      ),
    to: yup
      .string()
      .nullable()
      .test(
        'is-before-end',
        v.toAfterEnd,
        (value) => !dates.end_date || !value || !dayjs(value).isAfter(dayjs(dates.end_date))
      )
      .test(
        'is-after-from',
        v.toBeforeFrom,
        (value, context) =>
          !context.parent.from || !value || !dayjs(value).isBefore(dayjs(context.parent.from))
      ),
  });

function validateFetch(values: FetchValues, dates: ProductionDates): FetchErrors {
  try {
    fetchSchema(dates).validateSync(values, { abortEarly: false });
    return {};
  } catch (error) {
    const errors: FetchErrors = {};
    if (error instanceof yup.ValidationError) {
      for (const inner of error.inner) {
        const path = inner.path as keyof FetchValues | undefined;
        if (path && !errors[path]) errors[path] = inner.message;
      }
    }
    return errors;
  }
}

/** Web: a picked expense as a line of the batch. */
const toExpenseLine = (expense: ExpensesManifestRow): BatchLedgerExpense => ({
  original_journal_id: expense.id,
  ledger_id: expense.debit_ledger.id,
  ledger: expense.debit_ledger,
  quantity: 1,
  rate: expense.amount,
  remarks: expense.description,
  currency_id: expense.currency.id,
  currency: expense.currency,
  exchange_rate: expense.exchange_rate,
  isFetched: true,
});

const validDate = (value: string | null) => (value && dayjs(value).isValid() ? value : null);

type Props = {
  workCenter: WorkCenter;
  productionDates: ProductionDates;
  lines: BatchLedgerExpense[];
  getLines: () => BatchLedgerExpense[];
  onLinesChange: (next: BatchLedgerExpense[]) => void;
  trackForm: TrackLineForm;
  /** Bumped by "Submit without add": the add form starts empty again. */
  clearFormKey: number;
  /** The form's snackbar. */
  onNotice: (message: string) => void;
};

export default function OtherExpenses({
  workCenter,
  productionDates,
  lines,
  getLines,
  onLinesChange,
  trackForm,
  clearFormKey,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const [manual, setManual] = useState(false);
  const [manifest, setManifest] = useState<ExpensesManifestRow[] | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchedOnce, setFetchedOnce] = useState(false);

  // ---------- From / To (web's fetch form) ----------
  const [values, setValues] = useState<FetchValues>(() => ({
    from: validDate(productionDates.start_date),
    to: validDate(productionDates.end_date),
  }));
  const [errors, setErrors] = useState<FetchErrors>({});

  // Adjust state while rendering: From and To follow the batch dates when those change.
  const [seenDates, setSeenDates] = useState(productionDates);
  if (
    seenDates.start_date !== productionDates.start_date ||
    seenDates.end_date !== productionDates.end_date
  ) {
    setSeenDates(productionDates);
    const start = validDate(productionDates.start_date);
    const end = validDate(productionDates.end_date);
    setValues((current) => ({
      from: start && start !== seenDates.start_date ? start : current.from,
      to: end && end !== seenDates.end_date ? end : current.to,
    }));
  }

  const changeDate = (name: keyof FetchValues, value: string | null) => {
    const next = { ...values, [name]: value };
    setValues(next);
    // Web validates as the dates change.
    setErrors(validateFetch(next, productionDates));
  };

  // ---------- Fetch (web retrieveReport) ----------
  const fetchExpenses = async () => {
    const found = validateFetch(values, productionDates);
    setErrors(found);
    if (Object.keys(found).length) return;
    // Online only: offline, Fetch would wait for the network.
    if (!onlineManager.isOnline()) {
      onNotice(dictionary.offline.status.offline);
      return;
    }

    const params: ExpensesManifestParams = {
      from: values.from ?? '',
      to: values.to ?? '',
      cost_center_ids: [workCenter.cost_center.id],
      journalable_types: ['payment', 'journal_voucher'],
    };
    setFetching(true);
    try {
      const rows = await queryClient.fetchQuery({
        queryKey: mfgKeys.productionBatches.expensesManifest(organizationId, params),
        queryFn: () => productionBatchesApi.expensesManifest(params),
        // Web asks the server on every Fetch.
        staleTime: 0,
      });
      setManifest(rows);
      setFetchedOnce(true);
    } catch (error) {
      onNotice(getErrorMessage(error, t.mobile.fetchFailed));
    } finally {
      setFetching(false);
    }
  };

  // ---------- Picking (web handleCheckboxChange / handleCheckAll) ----------
  const isPicked = (expense: ExpensesManifestRow, current: BatchLedgerExpense[]) =>
    current.some((line) => line.original_journal_id === expense.id);

  const toggleExpense = (expense: ExpensesManifestRow) => {
    const current = getLines();
    onLinesChange(
      isPicked(expense, current)
        ? current.filter((line) => line.original_journal_id !== expense.id)
        : [...current, toExpenseLine(expense)]
    );
  };

  const toggleAll = () => {
    if (!manifest) return;
    const current = getLines();
    const allPicked = manifest.every((expense) => isPicked(expense, current));
    onLinesChange(
      allPicked
        ? current.filter(
            (line) => !manifest.some((expense) => expense.id === line.original_journal_id)
          )
        : [
            ...current,
            ...manifest
              .filter((expense) => !isPicked(expense, current))
              .map((expense) => toExpenseLine(expense)),
          ]
    );
  };

  // ---------- Lines ----------
  const replaceLine = (line: BatchLedgerExpense, index: number) =>
    onLinesChange(getLines().map((current, position) => (position === index ? line : current)));
  const addLine = (line: BatchLedgerExpense) => onLinesChange([...getLines(), line]);
  const removeLine = (index: number) =>
    onLinesChange(getLines().filter((_, position) => position !== index));

  const allPicked = !!manifest?.length && manifest.every((expense) => isPicked(expense, lines));
  const somePicked = !!manifest?.some((expense) => isPicked(expense, lines));

  return (
    <View style={styles.container}>
      <View style={styles.switchRow}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {t.titles.manuallyAddExpenses}
        </Text>
        <Switch
          value={manual}
          onValueChange={setManual}
          accessibilityLabel={t.titles.manuallyAddExpenses}
        />
      </View>

      {manual ? (
        <OtherExpensesItemForm
          key={clearFormKey}
          index={-1}
          onSave={(line) => addLine(line)}
          ref={(handle) => trackForm('expenses:add', handle)}
        />
      ) : (
        <View style={styles.container}>
          <DateTimeInput
            label={t.labels.from}
            value={values.from}
            minDate={validDate(productionDates.start_date)}
            error={errors.from}
            onChange={(next) => changeDate('from', next)}
          />
          <DateTimeInput
            label={t.labels.to}
            value={values.to}
            minDate={values.from}
            maxDate={validDate(productionDates.end_date)}
            clearLabel={format(t.mobile.clearField, { field: t.labels.to })}
            error={errors.to}
            onChange={(next) => changeDate('to', next)}
          />
          <View style={styles.fetchRow}>
            <Button
              mode="contained"
              loading={fetching}
              disabled={fetching}
              contentStyle={styles.button}
              onPress={() => void fetchExpenses()}
            >
              {t.buttons.fetch}
            </Button>
          </View>

          {fetching ? (
            <ProgressBar indeterminate color={palette.primary} />
          ) : manifest?.length ? (
            <View style={styles.list}>
              <Text style={[styles.title, { color: palette.textPrimary }]}>
                {t.titles.selectExpenseToAdd}
              </Text>
              <Checkbox.Item
                mode="android"
                position="leading"
                label={allPicked ? t.labels.uncheckAll : t.labels.checkAll}
                status={allPicked ? 'checked' : somePicked ? 'indeterminate' : 'unchecked'}
                onPress={toggleAll}
                style={styles.checkAll}
              />
              {manifest.map((expense) => {
                const picked = isPicked(expense, lines);
                return (
                  <Pressable
                    key={expense.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: picked }}
                    accessibilityLabel={`${expense.journalable.voucherNo} ${expense.debit_ledger.name}`}
                    onPress={() => toggleExpense(expense)}
                    style={[styles.expense, { borderColor: palette.divider }]}
                  >
                    <View pointerEvents="none">
                      <Checkbox.Android status={picked ? 'checked' : 'unchecked'} />
                    </View>
                    <View style={styles.grow}>
                      <Text style={[styles.voucher, { color: palette.textPrimary }]}>
                        {expense.journalable.voucherNo}
                      </Text>
                      <Text style={{ color: palette.textPrimary }}>
                        {expense.debit_ledger.name}
                      </Text>
                      {expense.description ? (
                        <Text style={[styles.small, { color: palette.textSecondary }]}>
                          {expense.description}
                        </Text>
                      ) : null}
                      <View style={styles.expenseFoot}>
                        <Text style={[styles.small, { color: palette.textSecondary }]}>
                          {`${tips.transactionDate}: ${readableDate(expense.journal_date)}`}
                        </Text>
                        <Text style={[styles.voucher, { color: palette.textPrimary }]}>
                          {currencyAmount(expense.amount, expense.journalable.currency?.code)}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : fetchedOnce ? (
            <InlineAlert severity="info">{t.messages.noExpenseToAdd}</InlineAlert>
          ) : null}
        </View>
      )}

      {lines.map((line, index) => (
        <OtherExpensesItemRow
          // Web keys the rows by position too.
          key={index}
          item={line}
          index={index}
          trackForm={trackForm}
          onReplace={replaceLine}
          onRemove={removeLine}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  title: { fontFamily: fonts.semiBold, fontSize: 15, flexShrink: 1 },
  fetchRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  button: { minHeight: 44 },
  list: { gap: 6 },
  checkAll: { paddingHorizontal: 0 },
  expense: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    borderTopWidth: 1,
    paddingVertical: 8,
    minHeight: 44,
  },
  grow: { flex: 1, gap: 2 },
  voucher: { fontFamily: fonts.semiBold },
  small: { fontSize: 13 },
  expenseFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
});
