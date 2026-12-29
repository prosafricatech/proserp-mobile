import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import {
  budgetsApi,
  type BudgetDetails,
} from '../../../../../api/modules/accounts/budgets/services';
import { projectsApi } from '../../../../../api/modules/projectManagement/projects/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { costCenterOptions } from '../../../../../components/form/costCenterOptions';
import { SelectInput } from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { budgetKeys, projectTimelineActivitiesKey } from './budgetQueries';
import BudgetFiltersPanel, {
  NO_FILTERS,
  uniqueFilterOptions,
  type BudgetFilters,
} from './budgetItems/BudgetFiltersPanel';
import {
  toTaskOptions,
  type BudgetCostCenter,
  type LedgerLine,
  type ProductLine,
  type SubcontractLine,
} from './budgetItems/budgetItemTypes';
import BudgetSummaryTab from './budgetItems/tabs/BudgetSummaryTab';
import LedgerItemsRow from './budgetItems/tabs/LedgerItemsRow';
import LedgerItemsTab, { type LedgerItemFormHandle } from './budgetItems/tabs/LedgerItemsTab';
import ProductItemsRow from './budgetItems/tabs/ProductItemsRow';
import ProductItemsTab from './budgetItems/tabs/ProductItemsTab';
import SubContractTasksRow from './budgetItems/tabs/SubContractTasksRow';
import SubContractTasksTab from './budgetItems/tabs/SubContractTasksTab';

const f = dictionary.accountsExtra.budgetForm.form;
const m = dictionary.accountsExtra.budgetForm.mobile;

const schema = yup.object({
  name: yup.string().required(f.errors.nameRequired),
  start_date: yup.string().required(f.errors.startDateRequired),
  end_date: yup
    .string()
    .required(f.errors.endDateRequired)
    .test('is-after-start-date', f.errors.endAfterStart, function (value) {
      const { start_date } = this.parent;
      if (!start_date || !value) return true;
      // Web compares new Date(…); dayjs also reads the backend's "YYYY-MM-DD HH:mm:ss".
      return dayjs(value).isAfter(dayjs(start_date));
    }),
  cost_center_id: yup
    .number()
    .required(f.errors.costCenterRequired)
    .positive(f.errors.costCenterRequired)
    .typeError(f.errors.costCenterRequired),
});

type FormValues = {
  id?: number;
  name: string;
  start_date: string | null;
  end_date: string | null;
  cost_center_id: number | null;
  remarks: string;
};

// Header fields a 400 response may name (mobile shows those errors under the fields).
const HEADER_FIELDS: (keyof FormValues)[] = [
  'name',
  'start_date',
  'end_date',
  'cost_center_id',
  'remarks',
];

const replaceAt = <T,>(items: T[], index: number, item: T) =>
  items.map((current, position) => (position === index ? item : current));
const removeAt = <T,>(items: T[], index: number) =>
  items.filter((_, position) => position !== index);

// Web useProjectProfile().project: the project whose budgets are open.
export type BudgetProject = { id: number; cost_center?: { id: number } | null };

export type BudgetsFormProps = {
  onClose: () => void;
  // Shows the backend's success message in the caller's snackbar (web shows it app-wide).
  onNotice: (message: string) => void;
  // The GET /budgets/{id} payload to edit or duplicate (with its lines).
  budget?: BudgetDetails | null;
  // Accounts > Budgets' create button passes false; a project's budgets keep true, like web.
  isProjectBudget?: boolean;
  isDuplicate?: boolean;
  // Project Management phase: pass the open project (web useProjectProfile). Outside a project
  // web has none, which is every caller today.
  project?: BudgetProject | null;
};

// Port of live-repo projectManagement/projects/profile/budgets/BudgetsForm.jsx: create, edit or
// duplicate a budget with its expense, product and subcontract task lines, as one full-screen
// form. The line forms and rows live in ./budgetItems (web budgetItems/tabs).
export default function BudgetsForm({
  onClose,
  onNotice,
  budget = null,
  isProjectBudget = true,
  isDuplicate = false,
  project = null,
}: BudgetsFormProps) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const costCenters: BudgetCostCenter[] = authOrganization?.costCenters ?? [];

  // ---------- Lines (web ledgerItems / productItems / subContractItems) ----------
  const [ledgerItems, setLedgerItems] = useState<LedgerLine[]>(budget?.ledger_items ?? []);
  const [productItems, setProductItems] = useState<ProductLine[]>(budget?.product_items ?? []);
  const [subContractItems, setSubContractItems] = useState<SubcontractLine[]>(
    budget?.subcontract_task_items ?? []
  );
  // WEB-QUIRK: web reloads the lines whenever the budget object changes (useEffect on budget),
  // so a refetch that brings changed data replaces the lines being edited.
  const [loadedBudget, setLoadedBudget] = useState(budget);
  if (budget !== loadedBudget) {
    setLoadedBudget(budget);
    setLedgerItems(budget?.ledger_items ?? []);
    setProductItems(budget?.product_items ?? []);
    setSubContractItems(budget?.subcontract_task_items ?? []);
  }

  // ---------- Form state ----------
  const [activeTab, setActiveTab] = useState(0);
  const [serverError, setServerError] = useState<Record<string, string[]> | null>(null);
  // Subcontract lines put aside per project (cost_centerable_id) when the cost center changes.
  const [subContractItemsByCostCenter, setSubContractItemsByCostCenter] = useState<
    Record<number, SubcontractLine[]>
  >({});
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [restoreTargetCostCenter, setRestoreTargetCostCenter] = useState<BudgetCostCenter | null>(
    null
  );
  const [showSubcontractLossDialog, setShowSubcontractLossDialog] = useState(false);
  const [pendingCostCenter, setPendingCostCenter] = useState<BudgetCostCenter | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [filters, setFilters] = useState<BudgetFilters>(NO_FILTERS);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [notice, setNotice] = useState('');

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    trigger,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      // WEB-QUIRK: a duplicate keeps the source budget's id in the POST body (and its lines keep
      // their ids).
      id: budget?.id,
      name: isDuplicate ? '' : (budget?.name ?? ''),
      start_date: !isDuplicate ? (budget?.start_date ?? null) : null,
      end_date: !isDuplicate ? (budget?.end_date ?? null) : null,
      // WEB-QUIRK: a duplicate starts without a cost center, also inside a project, where the
      // field is hidden (its error then shows nowhere).
      cost_center_id: !isDuplicate
        ? project?.cost_center?.id || budget?.cost_center_id || null
        : null,
      remarks: isDuplicate ? '' : budget?.remarks || '',
    },
  });
  const [costCenterId, startDate, endDate] = useWatch({
    control,
    name: ['cost_center_id', 'start_date', 'end_date'],
  });

  // ---------- Project tasks ----------
  const selectedCostCenter = costCenters.find(
    (center) => Number(center.id) === Number(costCenterId)
  );
  // The selected cost center's project, else the open project (none outside a project).
  const timelineProjectId = selectedCostCenter?.cost_centerable_id || project?.id;
  // Same cache as useProjectTasks; the form keeps web's whole task objects (code, unit, …),
  // which the line forms label and send back.
  const timelineQuery = useQuery({
    queryKey: projectTimelineActivitiesKey(organizationId, timelineProjectId),
    queryFn: () => projectsApi.activities(timelineProjectId!),
    enabled: !!timelineProjectId,
  });
  const allTasks = useMemo(() => toTaskOptions(timelineQuery.data), [timelineQuery.data]);

  // ---------- Tabs ----------
  const hasSubcontractTab = !!isProjectBudget && !!selectedCostCenter?.cost_centerable_id;
  const subcontractTabIndex = hasSubcontractTab ? 2 : -1;
  const summaryTabIndex = hasSubcontractTab ? 3 : 2;
  const tabsCount = hasSubcontractTab ? 4 : 3;
  // WEB-QUIRK: the Subcontract Task chip shows for any project cost center, but its content
  // only when isProjectBudget; otherwise that chip opens the summary and the Summary chip falls
  // back to it (Accounts > Budgets' new budget with a project cost center).
  const tabChips = [
    { key: 'expenseItems', label: f.tabs.expenseItems },
    { key: 'productItems', label: f.tabs.productItems },
    ...(selectedCostCenter?.cost_centerable_id
      ? [{ key: 'subcontractTask', label: f.tabs.subcontractTask }]
      : []),
    { key: 'summary', label: f.tabs.summary },
  ];

  // Web clamps the open tab to the tabs there are (useEffect on activeTab / tabsCount).
  const selectTab = (position: number) => setActiveTab(Math.min(position, tabsCount - 1));

  // ---------- Filters ----------
  const expenseFilterOptions = uniqueFilterOptions(
    ledgerItems.map((item) => ({
      id: item?.ledger_id || item?.ledger?.id || item?.expense_ledger?.id,
      label: item?.ledger?.name || item?.expense_ledger?.name,
    }))
  );
  const productFilterOptions = uniqueFilterOptions(
    productItems.map((item) => ({
      id: item?.product_id || item?.product?.id,
      label: item?.product_name || item?.product?.name,
    }))
  );
  const subTaskFilterOptions = uniqueFilterOptions(
    subContractItems.map((item) => ({
      id: item?.project_task_id || item?.project_task?.id,
      label: item?.project_task?.name || item?.project_task?.label,
    }))
  );

  // Rows keep their position in the full list (web filters { item, index } entries).
  const filterTaskId = filters.selectedItemable?.id;
  const matchesBoundTo = (item: { bound_to?: string | null; budget_itemable_id?: number | null }) =>
    !filterTaskId ||
    (item?.bound_to === filters.selectedBoundTo &&
      Number(item?.budget_itemable_id) === Number(filterTaskId));
  const ledgerEntries = ledgerItems
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        matchesBoundTo(item) &&
        (filters.expenseIds.length === 0 ||
          filters.expenseIds.includes(
            Number(item?.ledger_id || item?.ledger?.id || item?.expense_ledger?.id)
          ))
    );
  const productEntries = productItems
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        matchesBoundTo(item) &&
        (filters.productIds.length === 0 ||
          filters.productIds.includes(Number(item?.product_id || item?.product?.id)))
    );
  const subContractEntries = subContractItems
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        (!filterTaskId || Number(item?.project_task_id) === Number(filterTaskId)) &&
        (filters.subTaskIds.length === 0 ||
          filters.subTaskIds.includes(Number(item?.project_task_id)))
    );

  // ---------- Save mutation ----------
  const isEdit = !!budget && !isDuplicate;
  const saveBudget = useMutation({
    mutationFn: (payload: { id?: number } & Record<string, unknown>) =>
      isEdit ? budgetsApi.update({ ...payload, id: Number(payload.id) }) : budgetsApi.add(payload),
    onSuccess: (data) => {
      // Web invalidates ['projectBudgets'] and ['budgets-list']; every budget query (lists,
      // details, positions) lives under this key.
      void queryClient.invalidateQueries({ queryKey: budgetKeys.all(organizationId) });
      // Web closes the form and shows the message app-wide.
      if (data?.message) onNotice(data.message);
      onClose();
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 400) {
        // Web keeps validation_errors and shows date_overlap under the dates.
        const data = error.response.data as { validation_errors?: Record<string, string[]> };
        const validationErrors = data?.validation_errors ?? null;
        setServerError(validationErrors);
        // Web shows nothing else for a 400; mobile puts the header fields' errors under them and
        // any other message in the snackbar.
        const fieldErrors = getFieldErrors(error);
        const shown = HEADER_FIELDS.filter((field) => fieldErrors[field]);
        shown.forEach((field) => setError(field, { type: 'server', message: fieldErrors[field] }));
        if (!validationErrors?.date_overlap && shown.length === 0) {
          setNotice(getErrorMessage(error, m.somethingWentWrong));
        }
        return;
      }
      setNotice(getErrorMessage(error, m.somethingWentWrong));
    },
  });

  // ---------- Submit ----------
  // Web handleSubmitForm: the header fields with the line lists.
  const saveBudgetWith = (values: FormValues, lines: LedgerLine[]) =>
    saveBudget.mutate({
      ...values,
      ledger_items: lines,
      product_items: productItems,
      subcontract_task_items: subContractItems,
    });
  const handleSubmitForm = (values: FormValues) => saveBudgetWith(values, ledgerItems);

  const submitMainForm = () => void handleSubmit(handleSubmitForm)();

  // The open expense forms (add form and rows being edited), for "Add & Submit".
  const expenseForms = useRef(new Map<string, LedgerItemFormHandle>());
  const trackExpenseForm = (key: string, handle: LedgerItemFormHandle | null) => {
    if (handle) expenseForms.current.set(key, handle);
    else expenseForms.current.delete(key);
  };

  // Web onSubmit: an expense line typed but not added asks first.
  // Deviation (user decision, 2026-12-23): web keeps one isDirty flag that every expense form
  // sets, so a row edit opened after typing a new line clears it and the budget is saved without
  // that line, unasked. Mobile asks each open expense form.
  const submit = () =>
    void handleSubmit((values) => {
      const hasUnaddedLine = [...expenseForms.current.values()].some((form) => form.isDirty());
      if (activeTab === 0 && hasUnaddedLine) {
        setShowWarning(true);
        return;
      }
      handleSubmitForm(values);
    })();

  // While "Add & Submit" runs, every expense line change is also recorded here, because the
  // budget is saved in the same press, before React re-renders with the new list.
  const pendingLedgerItems = useRef<LedgerLine[] | null>(null);
  const updateLedgerItems = (update: (items: LedgerLine[]) => LedgerLine[]) => {
    if (pendingLedgerItems.current) {
      pendingLedgerItems.current = update(pendingLedgerItems.current);
    }
    setLedgerItems(update);
  };

  const submitWithoutAdd = () => {
    setShowWarning(false);
    submitMainForm();
  };

  // Web sets submitItemForm: every open expense form validates and applies its line, and a line
  // added by the add form submits the budget.
  // Deviation (user decisions, 2026-12-23): web submits the line lists it held before the add (a
  // stale closure), so its budget is saved without the line just added and without a row edit
  // applied in the same press. An untouched add form also fails with "required" errors. Mobile
  // applies the forms that hold input and, when they are all valid, saves the updated list.
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (pendingLedgerItems.current) return;
    setShowWarning(false);
    pendingLedgerItems.current = ledgerItems;
    const forms = [...expenseForms.current.values()].filter((form) => form.isDirty());
    const applied = await Promise.all(forms.map((form) => form.submitFromWarning()));
    const nextLedgerItems = pendingLedgerItems.current;
    pendingLedgerItems.current = null;
    if (applied.every(Boolean)) {
      void handleSubmit((values) => saveBudgetWith(values, nextLedgerItems))();
    }
  };

  // ---------- Cost center ----------
  // Web setValue('cost_center_id') plus its effects: a cost center without the subcontract tab
  // leaves that tab (to Expense Items), clamps the open tab and clears the task filters.
  const applyCostCenter = (next: BudgetCostCenter | null) => {
    setValue('cost_center_id', next?.id ?? null, { shouldValidate: true, shouldDirty: true });
    const nextHasSubcontractTab = !!isProjectBudget && !!next?.cost_centerable_id;
    const nextTab = activeTab === subcontractTabIndex && !next?.cost_centerable_id ? 0 : activeTab;
    // WEB-QUIRK: from the summary (4th tab) to a non-project cost center and back, the clamped
    // index opens the Subcontract Task tab.
    setActiveTab(Math.min(nextTab, (nextHasSubcontractTab ? 4 : 3) - 1));
    if (!nextHasSubcontractTab) {
      setFilters((current) => ({
        ...current,
        boundToOption: '',
        selectedItemable: null,
        selectedBoundTo: null,
        subTaskIds: [],
      }));
    }
  };

  // Web CostCenterSelector onChange: a project's subcontract lines are put aside when another
  // cost center is picked, and offered back when its project is picked again.
  const changeCostCenter = (next: BudgetCostCenter | null) => {
    const currentProjectId = selectedCostCenter?.cost_centerable_id;
    const nextProjectId = next?.cost_centerable_id;
    const saved = { ...subContractItemsByCostCenter };
    if (currentProjectId) saved[currentProjectId] = subContractItems;

    if (!nextProjectId && currentProjectId) {
      setSubContractItemsByCostCenter(saved);
      setSubContractItems([]);
    } else if (
      nextProjectId &&
      currentProjectId &&
      nextProjectId !== currentProjectId &&
      subContractItems.length > 0
    ) {
      setSubContractItemsByCostCenter(saved);
      setPendingCostCenter(next);
      setShowSubcontractLossDialog(true);
      return;
    }
    if (nextProjectId && saved[nextProjectId]?.length > 0) {
      setSubContractItemsByCostCenter(saved);
      setRestoreTargetCostCenter(next);
      setShowRestoreDialog(true);
      return;
    }
    setSubContractItemsByCostCenter(saved);
    applyCostCenter(next);
  };

  const restoreSubcontractLines = (restore: boolean) => {
    setShowRestoreDialog(false);
    const target = restoreTargetCostCenter;
    setSubContractItems(
      restore && target?.cost_centerable_id
        ? (subContractItemsByCostCenter[target.cost_centerable_id] ?? [])
        : []
    );
    setRestoreTargetCostCenter(null);
    applyCostCenter(target);
  };

  const continueCostCenterChange = () => {
    setShowSubcontractLossDialog(false);
    setSubContractItems([]);
    applyCostCenter(pendingCostCenter);
    setPendingCostCenter(null);
  };

  // ---------- Render ----------
  const title = budget
    ? format(isDuplicate ? f.titles.duplicate : f.titles.edit, { name: budget.name ?? '' })
    : isProjectBudget
      ? f.titles.newProject
      : f.titles.new;

  return (
    <>
      <FormDialog
        title={title}
        cancelLabel={f.buttons.cancel}
        submitLabel={f.buttons.submit}
        submitting={saveBudget.isPending}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={onClose}
        onSubmit={submit}
      >
        <TextField control={control} name="name" label={f.labels.budgetName} />

        <DateTimeInput
          label={f.labels.startDate}
          value={startDate}
          minDate={authOrganization?.organization.recording_start_date}
          error={errors.start_date?.message}
          onChange={(value) => {
            setServerError(null);
            setValue('start_date', value, { shouldValidate: true, shouldDirty: true });
          }}
        />
        <DateTimeInput
          label={f.labels.endDate}
          value={endDate}
          minDate={startDate}
          error={errors.end_date?.message}
          onChange={(value) => {
            setServerError(null);
            setValue('end_date', value, { shouldValidate: true, shouldDirty: true });
            void trigger('start_date');
          }}
        />

        {serverError?.date_overlap ? (
          <View style={[styles.alert, { borderColor: palette.error }]}>
            <Text style={{ color: palette.error }}>{serverError.date_overlap[0]}</Text>
          </View>
        ) : null}

        {/* Inside a project the project's cost center is used and the field is hidden. */}
        {!project ? (
          <SelectInput
            label={f.labels.costCenter}
            options={costCenterOptions(costCenters)}
            value={costCenterId ? String(costCenterId) : ''}
            error={errors.cost_center_id?.message}
            onChange={(option) =>
              changeCostCenter(
                costCenters.find((center) => String(center.id) === option.value) ?? null
              )
            }
          />
        ) : null}

        <TextField
          control={control}
          name="remarks"
          label={f.labels.remarks}
          multiline
          numberOfLines={2}
        />

        <BudgetFiltersPanel
          filters={filters}
          onChange={setFilters}
          show={showFiltersPanel}
          onShowChange={setShowFiltersPanel}
          hasSubcontractTab={hasSubcontractTab}
          tasks={allTasks}
          activeTab={activeTab}
          subcontractTabIndex={subcontractTabIndex}
          expenseOptions={expenseFilterOptions}
          productOptions={productFilterOptions}
          subTaskOptions={subTaskFilterOptions}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {tabChips.map((tab, position) => (
            <Chip
              key={tab.key}
              selected={activeTab === position}
              showSelectedCheck={false}
              mode={activeTab === position ? 'flat' : 'outlined'}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === position }}
              onPress={() => selectTab(position)}
            >
              {tab.label}
            </Chip>
          ))}
        </ScrollView>

        {activeTab === 0 ? (
          <View style={styles.lines}>
            <LedgerItemsTab
              tasks={allTasks}
              costCenter={selectedCostCenter}
              onSubmitLine={(line) => updateLedgerItems((items) => [...items, line])}
              onNotice={setNotice}
              ref={(handle) => trackExpenseForm('add', handle)}
            />
            {ledgerEntries.map(({ item, index }) => (
              <LedgerItemsRow
                key={`${item?.id ?? 'new'}-${index}`}
                line={item}
                index={index}
                tasks={allTasks}
                costCenter={selectedCostCenter}
                onReplace={(position, line) =>
                  updateLedgerItems((items) => replaceAt(items, position, line))
                }
                onRemove={(position) => updateLedgerItems((items) => removeAt(items, position))}
                onNotice={setNotice}
                formRef={(handle) => trackExpenseForm(`row-${index}`, handle)}
              />
            ))}
          </View>
        ) : null}

        {activeTab === 1 ? (
          <View style={styles.lines}>
            <ProductItemsTab
              tasks={allTasks}
              costCenter={selectedCostCenter}
              onSubmitLine={(line) => setProductItems((items) => [...items, line])}
              onNotice={setNotice}
            />
            {productEntries.map(({ item, index }) => (
              <ProductItemsRow
                key={`${item?.id ?? 'new'}-${index}`}
                line={item}
                index={index}
                tasks={allTasks}
                costCenter={selectedCostCenter}
                onReplace={(position, line) =>
                  setProductItems((items) => replaceAt(items, position, line))
                }
                onRemove={(position) => setProductItems((items) => removeAt(items, position))}
                onNotice={setNotice}
              />
            ))}
          </View>
        ) : null}

        {activeTab === subcontractTabIndex && selectedCostCenter?.cost_centerable_id ? (
          <View style={styles.lines}>
            <SubContractTasksTab
              tasks={allTasks}
              onSubmitLine={(line) => setSubContractItems((items) => [...items, line])}
            />
            {subContractEntries.map(({ item, index }) => (
              <SubContractTasksRow
                key={`${item?.id ?? 'new'}-${index}`}
                line={item}
                index={index}
                tasks={allTasks}
                onReplace={(position, line) =>
                  setSubContractItems((items) => replaceAt(items, position, line))
                }
                onRemove={(position) => setSubContractItems((items) => removeAt(items, position))}
              />
            ))}
          </View>
        ) : null}

        {activeTab === summaryTabIndex ? (
          <BudgetSummaryTab
            ledgerItems={ledgerEntries.map(({ item }) => item)}
            productItems={productEntries.map(({ item }) => item)}
            subContractItems={subContractEntries.map(({ item }) => item)}
            hasSubcontractTab={hasSubcontractTab}
          />
        ) : null}
      </FormDialog>

      <Portal>
        <Dialog visible={showRestoreDialog} onDismiss={() => setShowRestoreDialog(false)}>
          <Dialog.Title>{f.dialogs.restoreTitle}</Dialog.Title>
          <Dialog.Content>
            <Text>{f.dialogs.restoreText}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => restoreSubcontractLines(false)}>{f.buttons.startNew}</Button>
            <Button mode="contained" onPress={() => restoreSubcontractLines(true)}>
              {f.buttons.restorePrevious}
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={showSubcontractLossDialog}
          onDismiss={() => setShowSubcontractLossDialog(false)}
        >
          <Dialog.Title>{f.dialogs.lossTitle}</Dialog.Title>
          <Dialog.Content>
            <Text>{f.dialogs.lossText}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowSubcontractLossDialog(false)}>{f.buttons.cancel}</Button>
            <Button
              mode="contained"
              buttonColor={palette.warning}
              onPress={continueCostCenterChange}
            >
              {f.buttons.continue}
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <Dialog.Title>{f.dialogs.unsavedTitle}</Dialog.Title>
          <Dialog.Content>
            <Text>{f.dialogs.unsavedText}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.stackedActions}>
            <Button mode="contained" onPress={() => void addAndSubmit()}>
              {f.buttons.addAndSubmit}
            </Button>
            <Button mode="outlined" textColor={palette.warning} onPress={submitWithoutAdd}>
              {f.buttons.submitWithoutAdd}
            </Button>
            <Button onPress={() => setShowWarning(false)}>{f.buttons.cancel}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  tabs: { gap: 8, paddingVertical: 8 },
  lines: { gap: 8 },
  stackedActions: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
});
