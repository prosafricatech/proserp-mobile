// Port of live-repo bioProduction/batches/BatchDetail.tsx (BatchDetailContent): the batch header
// (back to the list, edit, delete, merge alerts and undo), the tabs (summary, stages, inputs,
// costs, mortality, weights, movements, write-offs and harvests, produce) with each tab's
// actions, and their dialogs. Batch actions refresh batchActionKeys(org, batchId) from
// bioQueries.ts. The page gate is BatchDetail.tsx.
//
// Web's tab strip becomes a row of chips; a tab opened once stays mounted when another is
// chosen (as on a project's profile), so it keeps its scroll position and pages. Web asks to
// confirm with Yes / No; mobile's confirm dialog keeps open, busy, until the request answers.
// Dialogs render in the root Portal.Host and are handed the batch and the page's notice.

import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Portal, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { batchesApi } from '../../../api/modules/bioProduction/batches/services';
import type {
  BatchExpense,
  BatchHarvest,
  BatchInput,
  BatchMortality,
  BatchProduce,
  BatchStage,
  BioMessage,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { EmptyState, Loading } from '../../../components/common/ScreenState';
import { dictionary, format } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import { batchActionKeys, bioKeys } from '../bioQueries';
import RoundView from '../rounds/RoundView';
import { animalText } from '../shared/animalText';
import { isUnavailableOffline } from '../shared/bioReferenceQueries';
import { stamp } from '../shared/dateTime';
import { useBioAccess } from '../shared/useBioAccess';
import { useBioMoney } from '../shared/useBioMoney';
import BatchStatusChip from './BatchStatusChip';
import BatchSummary from './detail/BatchSummary';
import {
  ExpensesTable,
  InputsTable,
  MortalityTable,
  MovementsTable,
  OutcomesTable,
  ProduceTable,
  StagesTable,
  WeightsTable,
} from './detail/BatchTables';
import { usePagedBatchList } from './detail/usePagedBatchList';
import AdvanceDialog from './dialogs/AdvanceDialog';
import CloseDialog from './dialogs/CloseDialog';
import EditDialog from './dialogs/EditDialog';
import EditInputRecordDialog from './dialogs/EditInputRecordDialog';
import ExpenseDialog from './dialogs/ExpenseDialog';
import HarvestDialog from './dialogs/HarvestDialog';
import InputDialog from './dialogs/InputDialog';
import MergeDialog from './dialogs/MergeDialog';
import MortalityDialog from './dialogs/MortalityDialog';
import OpeningStockDialog from './dialogs/OpeningStockDialog';
import ProduceDialog from './dialogs/ProduceDialog';
import StageDateDialog from './dialogs/StageDateDialog';
import TransferDialog from './dialogs/TransferDialog';
import WeightDialog from './dialogs/WeightDialog';
import WriteOffDialog from './dialogs/WriteOffDialog';

const bio = dictionary.bioProduction;
const text = bio.batches;

type DialogName =
  | 'mortality'
  | 'weight'
  | 'input'
  | 'expense'
  | 'transfer'
  | 'advance'
  | 'undoStage'
  | 'merge'
  | 'openingStock'
  | 'writeOff'
  | 'harvest'
  | 'produce'
  | 'close'
  | 'edit';

type TabName = keyof typeof text.tabs;

const TABS = Object.keys(text.tabs) as TabName[];

type TabAction = {
  name: DialogName;
  label: string;
  variant?: 'contained' | 'outlined';
  color?: 'error' | 'primary';
};

/** A request the person confirms first, and what follows when it succeeds. */
type Confirmation = {
  message: string;
  confirmLabel: string;
  run: () => Promise<BioMessage>;
  onDone?: (data: BioMessage) => void;
};

export type BatchDetailContentProps = { batchId: number };

export default function BatchDetailContent({ batchId }: BatchDetailContentProps) {
  // The drawer keeps this screen mounted when another batch is opened: start afresh for it.
  return <BatchPage key={batchId} batchId={batchId} />;
}

function BatchPage({ batchId }: BatchDetailContentProps) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const access = useBioAccess().batches;
  const money = useBioMoney();

  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [selectedTab, setSelectedTab] = useState<TabName>('summary');
  // Tabs opened so far, kept mounted (see TabPanel).
  const [visitedTabs, setVisitedTabs] = useState<TabName[]>(['summary']);
  const [editingStage, setEditingStage] = useState<BatchStage | null>(null);
  const [editingMortality, setEditingMortality] = useState<BatchMortality | null>(null);
  const [viewingRecord, setViewingRecord] = useState<number | null>(null);
  const [editingInputRecord, setEditingInputRecord] = useState<number | null>(null);
  const [editingInput, setEditingInput] = useState<BatchInput | null>(null);
  const [editingHarvest, setEditingHarvest] = useState<BatchHarvest | null>(null);
  const [editingProduce, setEditingProduce] = useState<BatchProduce | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [notice, setNotice] = useState('');

  // ---------- queries ----------

  const batchQuery = useQuery({
    queryKey: bioKeys.batches.detail(organizationId, batchId),
    queryFn: () => batchesApi.get(batchId),
    enabled: organizationId != null,
  });
  const batch = batchQuery.data;

  const [inputsType, setInputsType] = useState<string | number>('');
  const inputs = usePagedBatchList<BatchInput>(batchId, bioKeys.batches.inputs, batchesApi.inputs, {
    type: inputsType || undefined,
  });
  const expenses = usePagedBatchList<BatchExpense>(
    batchId,
    bioKeys.batches.expenses,
    batchesApi.expenses
  );
  const mortalities = usePagedBatchList<BatchMortality>(
    batchId,
    bioKeys.batches.mortalities,
    batchesApi.mortalities
  );
  const produce = usePagedBatchList<BatchProduce>(
    batchId,
    bioKeys.batches.produce,
    batchesApi.produce
  );

  // ---------- removals, undo and delete (confirmed first) ----------

  const refresh = () =>
    batchActionKeys(organizationId, batchId).forEach((queryKey) =>
      queryClient.invalidateQueries({ queryKey })
    );
  const onRemoved = (data: BioMessage) => {
    refresh();
    setNotice(data.message);
  };

  const confirmMutation = useMutation({
    mutationFn: (action: Confirmation) => action.run(),
    onSuccess: (data, action) => {
      setConfirmation(null);
      (action.onDone ?? onRemoved)(data);
    },
    onError: (error) => {
      setConfirmation(null);
      setNotice(getErrorMessage(error));
    },
  });

  const confirmDelete = (message: string, run: Confirmation['run']) =>
    setConfirmation({ message, confirmLabel: bio.common.delete, run });

  // ---------- page states ----------

  if (isUnavailableOffline(batchQuery)) {
    return <EmptyState message={dictionary.offline.notAvailableOffline} />;
  }
  if (batchQuery.isLoading) return <Loading />;
  if (batchQuery.isError || !batch) {
    return (
      <EmptyState message={text.noBatch}>
        <Button mode="outlined" onPress={() => batchQuery.refetch()}>
          {dictionary.shell.retry}
        </Button>
      </EmptyState>
    );
  }

  const open = batch.status === 'on progress';
  const animals = batch.species_template?.count_label;
  const close = () => setDialog(null);
  const hasProduce =
    (batch.stages ?? []).some((stage) => stage.purpose === 'bearer') || produce.total > 0;

  const visibleTabs = TABS.filter((name) => name !== 'produce' || hasProduce);
  const activeTab = visibleTabs.includes(selectedTab) ? selectedTab : 'summary';
  const mountedTabs = visibleTabs.filter((tab) => tab === activeTab || visitedTabs.includes(tab));
  const selectTab = (tab: TabName) => {
    setSelectedTab(tab);
    setVisitedTabs((current) => (current.includes(tab) ? current : [...current, tab]));
  };

  const openBatch = (id: number) => navigation.navigate('BioBatchDetail', { id });

  // Each action sits on the tab it belongs to, as on a project's profile; a closed batch has none.
  const act = (
    name: DialogName,
    label: string,
    variant?: TabAction['variant'],
    color?: TabAction['color']
  ): TabAction => ({ name, label, variant, color });
  const stages = batch.stages ?? [];
  const tabActions: Partial<Record<TabName, TabAction[]>> = open
    ? {
        stages: access.manage
          ? [
              ...(stages.length === 1 &&
              !(batch.merges_in ?? []).length &&
              !(batch.harvests ?? []).length &&
              !(batch.mortality_writeoffs ?? []).length
                ? [act('openingStock', text.actions.openingStock)]
                : []),
              ...(stages.length > 1 ? [act('undoStage', text.actions.undoStage)] : []),
              act('merge', text.actions.merge),
              act('advance', text.actions.advance, 'contained'),
            ]
          : [],
        inputs: access.record ? [act('input', text.actions.input, 'contained')] : [],
        costs: access.record ? [act('expense', text.actions.expense, 'contained')] : [],
        mortality: access.record ? [act('mortality', text.actions.mortality, 'contained')] : [],
        weights: access.record ? [act('weight', text.actions.weight, 'contained')] : [],
        movements: access.manage ? [act('transfer', text.actions.transfer, 'contained')] : [],
        outcomes: [
          ...(access.writeOff ? [act('writeOff', text.actions.writeOff)] : []),
          ...(access.harvest ? [act('harvest', text.actions.harvest, 'contained')] : []),
          ...(access.manage ? [act('close', text.actions.close, 'outlined', 'error')] : []),
        ],
        produce:
          batch.current_stage?.purpose === 'bearer' && access.harvest
            ? [act('produce', text.actions.produce, 'contained')]
            : [],
      }
    : {};

  const runAction = (action: TabAction) =>
    action.name === 'undoStage'
      ? setConfirmation({
          message: text.dialogs.confirmUndoStage,
          confirmLabel: text.mobile.yes,
          run: () => batchesApi.undoStage({ id: batchId }),
        })
      : setDialog(action.name);

  // ---------- tab content ----------

  const tabContent = (tab: TabName) => {
    switch (tab) {
      case 'summary':
        return <BatchSummary batch={batch} />;
      case 'stages':
        return (
          <StagesTable
            batch={batch}
            onEditStage={open && access.manage ? setEditingStage : undefined}
          />
        );
      case 'inputs':
        return (
          <InputsTable
            inputs={inputs.rows}
            canEdit={open && access.record}
            onRemove={(input) =>
              confirmDelete(text.dialogs.confirmDeleteInput, () =>
                batchesApi.deleteInput({ id: batchId, eventId: input.id })
              )
            }
            onEdit={(input) =>
              input.daily_record_id
                ? setEditingInputRecord(input.daily_record_id)
                : setEditingInput(input)
            }
            onOpenRecord={setViewingRecord}
            type={inputsType}
            onTypeChange={(type) => {
              setInputsType(type);
              inputs.setPage(0);
            }}
            page={inputs.page}
            limit={inputs.limit}
            total={inputs.total}
            totalCost={inputs.response?.total_cost ?? 0}
            onPageChange={inputs.setPage}
            onLimitChange={inputs.setLimit}
          />
        );
      case 'costs':
        return (
          <ExpensesTable
            rows={expenses.rows}
            canEdit={open && access.record}
            onRemove={(expenseId) =>
              confirmDelete(text.dialogs.confirmDeleteExpense, () =>
                batchesApi.deleteExpense({ id: batchId, expenseId })
              )
            }
            page={expenses.page}
            limit={expenses.limit}
            total={expenses.total}
            totalAmount={expenses.response?.total_amount ?? 0}
            onPageChange={expenses.setPage}
            onLimitChange={expenses.setLimit}
          />
        );
      case 'mortality':
        return (
          <MortalityTable
            batch={batch}
            rows={mortalities.rows}
            page={mortalities.page}
            limit={mortalities.limit}
            total={mortalities.total}
            totalQuantity={mortalities.response?.total_quantity ?? 0}
            onOpenRecord={setViewingRecord}
            onEdit={open && access.record ? setEditingMortality : undefined}
            onDelete={(row) =>
              confirmDelete(text.dialogs.confirmDeleteMortality, () =>
                batchesApi.deleteMortality({ id: batchId, eventId: row.id })
              )
            }
            onPageChange={mortalities.setPage}
            onLimitChange={mortalities.setLimit}
          />
        );
      case 'weights':
        return <WeightsTable batch={batch} />;
      case 'movements':
        return <MovementsTable batch={batch} />;
      case 'outcomes':
        return (
          <OutcomesTable
            batch={batch}
            // WEB-QUIRK: the latest harvest can be corrected or taken back on a closed batch
            // too; web gates these buttons on the harvest permission only.
            canChange={access.harvest}
            onEditHarvest={setEditingHarvest}
            onDeleteHarvest={(harvest) =>
              confirmDelete(text.dialogs.confirmDeleteHarvest, () =>
                batchesApi.deleteHarvest({ id: batchId, harvestId: harvest.id })
              )
            }
          />
        );
      case 'produce':
        return (
          <ProduceTable
            rows={produce.rows}
            page={produce.page}
            limit={produce.limit}
            total={produce.total}
            totalCost={produce.response?.total_cost ?? 0}
            latestId={
              open && access.harvest && produce.page === 0 ? produce.rows[0]?.id : undefined
            }
            onEdit={setEditingProduce}
            onDelete={(row) =>
              confirmDelete(text.dialogs.confirmDeleteProduce, () =>
                batchesApi.deleteProduce({ id: batchId, collectionId: row.id })
              )
            }
            onPageChange={produce.setPage}
            onLimitChange={produce.setLimit}
          />
        );
    }
  };

  const toolbar = (tab: TabName) => {
    const actions = tabActions[tab] ?? [];
    if (!actions.length) return null;

    return (
      <View style={styles.toolbar}>
        {actions.map((action) => {
          const danger = action.color === 'error';
          return (
            <Button
              key={action.name}
              compact
              mode={action.variant ?? 'outlined'}
              textColor={danger ? palette.error : undefined}
              style={danger ? { borderColor: palette.error } : undefined}
              onPress={() => runAction(action)}
            >
              {action.label}
            </Button>
          );
        })}
      </View>
    );
  };

  // ---------- page ----------

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* ---------- header ---------- */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <IconButton
            icon="arrow-left"
            style={styles.iconButton}
            accessibilityLabel={text.backToList}
            onPress={() => navigation.navigate('BioBatches')}
          />
          <Text accessibilityRole="header" style={[styles.batchNo, { color: palette.textPrimary }]}>
            {batch.batchNo}
          </Text>
          <BatchStatusChip status={batch.status} />
        </View>
        <Text style={{ color: palette.textSecondary }}>
          {`${batch.species_template?.name ?? ''} · ${batch.farm?.name ?? ''} · ${
            batch.production_unit?.name ?? ''
          }`}
          {batch.farm?.cost_center?.name
            ? ` · ${text.labels.costCenter}: ${batch.farm.cost_center.name}`
            : ''}
        </Text>
        {(open && access.manage) || (open && access.delete) ? (
          <View style={styles.headerActions}>
            {open && access.manage ? (
              <Button
                compact
                mode="outlined"
                icon="pencil-outline"
                onPress={() => setDialog('edit')}
              >
                {text.actions.edit}
              </Button>
            ) : null}
            {open && access.delete ? (
              <Button
                compact
                mode="outlined"
                icon="delete-outline"
                textColor={palette.error}
                style={{ borderColor: palette.error }}
                onPress={() =>
                  setConfirmation({
                    message: text.dialogs.confirmDeleteBatch,
                    confirmLabel: bio.common.delete,
                    run: () => batchesApi.remove(batchId),
                    onDone: (data) => {
                      queryClient.invalidateQueries({
                        queryKey: bioKeys.batches.list(organizationId),
                      });
                      setNotice(data.message);
                      navigation.navigate('BioBatches');
                    },
                  })
                }
              >
                {text.actions.delete}
              </Button>
            ) : null}
          </View>
        ) : null}

        {/* ---------- merges ---------- */}
        {(batch.merges_out ?? []).length > 0 ? (
          <View style={[styles.mergeBox, { borderColor: palette.info }]}>
            {(batch.merges_out ?? []).map((merge) => (
              <Text key={merge.id} style={{ color: palette.textPrimary }}>
                {`${format(animalText(text.merge.movedOut, animals), {
                  count: merge.quantity.toLocaleString(),
                  date: stamp(merge.merge_date),
                })} `}
                <BatchLink
                  label={merge.into_batch?.batchNo ?? `#${merge.into_batch_id}`}
                  onPress={() => openBatch(merge.into_batch_id)}
                />
                {merge.new_batch ? ` (${text.merge.newBatch})` : ''}
                {merge.cost_amount != null
                  ? ` · ${format(text.merge.costCarried, { amount: money(merge.cost_amount) })}`
                  : ''}
              </Text>
            ))}
            {access.manage ? (
              <Button
                compact
                style={styles.mergeAction}
                onPress={() =>
                  setConfirmation({
                    message: animalText(text.dialogs.confirmUndoMerge, animals),
                    confirmLabel: text.mobile.yes,
                    run: () => batchesApi.undoMerge({ id: batchId }),
                  })
                }
              >
                {text.actions.undoMerge}
              </Button>
            ) : null}
          </View>
        ) : null}
        {(batch.merges_in ?? []).map((merge) => (
          <InlineAlert key={merge.id} severity="info">
            {`${format(animalText(text.merge.mergesIn, animals), {
              count: merge.quantity.toLocaleString(),
              date: stamp(merge.merge_date),
            })} `}
            <BatchLink
              label={merge.from_batch?.batchNo ?? `#${merge.from_batch_id}`}
              onPress={() => openBatch(merge.from_batch_id)}
            />
            {merge.cost_amount != null
              ? ` · ${format(text.merge.costCarried, { amount: money(merge.cost_amount) })}`
              : ''}
          </InlineAlert>
        ))}
      </View>

      {/* ---------- tab bar ---------- */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
        style={styles.tabBar}
      >
        {visibleTabs.map((tab) => {
          const selected = tab === activeTab;
          return (
            <Chip
              key={tab}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => selectTab(tab)}
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {text.tabs[tab]}
            </Chip>
          );
        })}
      </ScrollView>

      {/* ---------- tab content ---------- */}
      <View style={styles.flex}>
        {mountedTabs.map((tab) => (
          <TabPanel key={tab} visible={tab === activeTab}>
            <ScrollView
              contentContainerStyle={styles.panelContent}
              keyboardShouldPersistTaps="handled"
            >
              {toolbar(tab)}
              {tabContent(tab)}
            </ScrollView>
          </TabPanel>
        ))}
      </View>

      {/* ---------- dialogs ---------- */}
      {editingStage ? (
        <StageDateDialog
          batch={batch}
          stage={editingStage}
          onClose={() => setEditingStage(null)}
          onNotice={setNotice}
        />
      ) : null}
      {editingInputRecord !== null ? (
        <EditInputRecordDialog
          recordId={editingInputRecord}
          farmId={batch.farm_id}
          onNotice={setNotice}
          onClose={() => {
            setEditingInputRecord(null);
            refresh();
          }}
        />
      ) : null}
      {editingInput ? (
        <InputDialog
          batch={batch}
          record={editingInput}
          onClose={() => setEditingInput(null)}
          onNotice={setNotice}
        />
      ) : null}
      {editingMortality ? (
        <MortalityDialog
          batch={batch}
          record={editingMortality}
          onClose={() => setEditingMortality(null)}
          onNotice={setNotice}
        />
      ) : null}
      {viewingRecord !== null ? (
        <RoundView recordId={viewingRecord} onClose={() => setViewingRecord(null)} />
      ) : null}
      {editingHarvest ? (
        <HarvestDialog
          batch={batch}
          record={editingHarvest}
          onClose={() => setEditingHarvest(null)}
          onNotice={setNotice}
        />
      ) : null}
      {editingProduce ? (
        <ProduceDialog
          batch={batch}
          record={editingProduce}
          onClose={() => setEditingProduce(null)}
          onNotice={setNotice}
        />
      ) : null}

      {open && dialog === 'edit' ? (
        <EditDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'mortality' ? (
        <MortalityDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'weight' ? (
        <WeightDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'input' ? (
        <InputDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'expense' ? (
        <ExpenseDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'transfer' ? (
        <TransferDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'advance' ? (
        <AdvanceDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'merge' ? (
        <MergeDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'openingStock' ? (
        <OpeningStockDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'writeOff' ? (
        <WriteOffDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'produce' ? (
        <ProduceDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'harvest' ? (
        <HarvestDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}
      {open && dialog === 'close' ? (
        <CloseDialog batch={batch} onClose={close} onNotice={setNotice} />
      ) : null}

      <ConfirmDialog
        visible={!!confirmation}
        title={bio.common.confirmDeleteTitle}
        message={confirmation?.message}
        confirmLabel={confirmation?.confirmLabel}
        confirming={confirmMutation.isPending}
        onCancel={() => {
          if (!confirmMutation.isPending) setConfirmation(null);
        }}
        onConfirm={() => confirmation && confirmMutation.mutate(confirmation)}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

/** Another batch named in a merge alert, opening it (web Link). */
function BatchLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette } = useAppTheme();

  return (
    <Text
      accessibilityRole="link"
      accessibilityLabel={format(text.mobile.openBatch, { batch: label })}
      onPress={onPress}
      suppressHighlighting
      style={[styles.link, { color: palette.primary }]}
    >
      {label}
    </Text>
  );
}

// Mobile: a tab the user has opened stays mounted when they switch away (web renders only the
// open tab), so it keeps its scroll position and pages. Like React Navigation's
// ResourceSavingView, a hidden tab keeps its size but moves off screen, and ignores touches and
// screen readers.
function TabPanel({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.panel]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <View collapsable={false} style={visible ? styles.flex : styles.offscreen}>
        {children}
      </View>
    </View>
  );
}

// How far a hidden tab moves (React Navigation's ResourceSavingView uses the same offset).
const OFFSCREEN = 30000;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: { paddingHorizontal: 12, paddingTop: 8, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  iconButton: { margin: 0, width: 44, height: 44 },
  batchNo: { fontFamily: fonts.bold, fontSize: 20, marginRight: 4 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mergeBox: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  mergeAction: { alignSelf: 'flex-end' },
  link: { textDecorationLine: 'underline', fontFamily: fonts.medium },
  panel: { overflow: 'hidden' },
  offscreen: { flex: 1, top: OFFSCREEN },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  panelContent: { paddingHorizontal: 12, paddingBottom: 32 },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    paddingBottom: 8,
  },
});
