// Port of batchServices in live-repo bioProduction/bio-production-services.js. The BFF
// (api/bioProduction/batches and batches/[...path]) forwards everything beneath
// /api/bioProduction/batches unchanged, with the query and body, to /bio-production/batches.
// Like web, every batch action takes the batch id beside its body: ({ id, ...body }).

import { api } from '../../../client';
import type {
  AdvanceStagePayload,
  Batch,
  BatchCreated,
  BatchExpense,
  BatchInput,
  BatchMeasurementTrend,
  BatchMortality,
  BatchPayload,
  BatchProduce,
  BatchSummary,
  BatchUpdatePayload,
  BatchWeightChecks,
  BioListParams,
  BioMessage,
  BioPage,
  ClosePayload,
  CorrectOpeningPayload,
  ExpensePayload,
  FeedHorizon,
  FeedProjectionData,
  HarvestPayload,
  InputPayload,
  MergePayload,
  MergePreview,
  MergePreviewPayload,
  MergeTarget,
  MortalityPayload,
  PagedBatchList,
  ProduceCostPreview,
  ProducePayload,
  StageDatePayload,
  TransferPayload,
  WeightCheck,
  WeightCheckParams,
  WeightSamplingPayload,
  WriteOffPayload,
  WriteOffPreview,
} from '../types';

const path = '/bio-production/batches';

type BatchId = { id: number };

/** Web usePagedBatchList: page (1-based) and limit, plus the tab's filters (inputs: type). */
type PagedParams = { page?: number; limit?: number } & Record<string, unknown>;

export const batchesApi = {
  // ---- The batch itself (web crud) ----

  // Web crud getList: page (default 1) and limit (default 10) with every other param
  // (farm_id, status, stage, keyword).
  // Web: batchServices.getList → /api/bioProduction/batches → GET /bio-production/batches.
  async list({ page = 1, limit = 10, ...params }: BioListParams = {}) {
    const { data } = await api.get<BioPage<Batch>>(path, { params: { page, limit, ...params } });
    return data;
  },

  // Web: batchServices.get → /api/bioProduction/batches/{id} → GET /bio-production/batches/{id}.
  async get(id: number) {
    const { data } = await api.get<Batch>(`${path}/${id}`);
    return data;
  },

  // BatchForm opens the new batch with the id the server answers.
  // Web: batchServices.add → /api/bioProduction/batches → POST /bio-production/batches.
  async create(payload: BatchPayload) {
    const { data } = await api.post<BatchCreated>(path, payload);
    return data;
  },

  // EditDialog; web crud update sends the id in the body too.
  // Web: batchServices.update → /api/bioProduction/batches/{id} → PUT /bio-production/batches/{id}.
  async update(payload: BatchUpdatePayload) {
    const { data } = await api.put<BioMessage>(`${path}/${payload.id}`, payload);
    return data;
  },

  // Web: batchServices.delete → /api/bioProduction/batches/{id} → DELETE /bio-production/batches/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },

  // ---- Stages and merges ----

  // Web: batchServices.advanceStage → /api/bioProduction/batches/{id}/advance-stage → POST /bio-production/batches/{id}/advance-stage.
  async advanceStage({ id, ...body }: BatchId & AdvanceStagePayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/advance-stage`, body);
    return data;
  },

  // Web: batchServices.undoStage → /api/bioProduction/batches/{id}/undo-stage → POST /bio-production/batches/{id}/undo-stage.
  async undoStage({ id }: BatchId) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/undo-stage`, {});
    return data;
  },

  // Web: batchServices.correctOpening → /api/bioProduction/batches/{id}/correct-opening → POST /bio-production/batches/{id}/correct-opening.
  async correctOpening({ id, ...body }: BatchId & CorrectOpeningPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/correct-opening`, body);
    return data;
  },

  // Web: batchServices.updateStage → /api/bioProduction/batches/{id}/stages/{stageId} → PUT /bio-production/batches/{id}/stages/{stageId}.
  async updateStage({ id, stageId, ...body }: BatchId & { stageId: number } & StageDatePayload) {
    const { data } = await api.put<BioMessage>(`${path}/${id}/stages/${stageId}`, body);
    return data;
  },

  // Web: batchServices.mergeTargets → /api/bioProduction/batches/{id}/merge-targets → GET /bio-production/batches/{id}/merge-targets.
  async mergeTargets(id: number) {
    const { data } = await api.get<{ data: MergeTarget[] }>(`${path}/${id}/merge-targets`);
    return data;
  },

  // Web: batchServices.mergePreview → /api/bioProduction/batches/{id}/merge-preview → POST /bio-production/batches/{id}/merge-preview.
  async mergePreview({ id, ...body }: BatchId & MergePreviewPayload) {
    const { data } = await api.post<{ preview: MergePreview }>(`${path}/${id}/merge-preview`, body);
    return data;
  },

  // Web: batchServices.merge → /api/bioProduction/batches/{id}/merge → POST /bio-production/batches/{id}/merge.
  async merge({ id, ...body }: BatchId & MergePayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/merge`, body);
    return data;
  },

  // Web: batchServices.undoMerge → /api/bioProduction/batches/{id}/undo-merge → POST /bio-production/batches/{id}/undo-merge.
  async undoMerge({ id }: BatchId) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/undo-merge`, {});
    return data;
  },

  // Web: batchServices.transfer → /api/bioProduction/batches/{id}/transfers → POST /bio-production/batches/{id}/transfers.
  async transfer({ id, ...body }: BatchId & TransferPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/transfers`, body);
    return data;
  },

  // ---- Mortality ----

  // Web: batchServices.getMortalities → /api/bioProduction/batches/{id}/mortalities → GET /bio-production/batches/{id}/mortalities.
  async mortalities(id: number, params: PagedParams = {}) {
    const { data } = await api.get<PagedBatchList<BatchMortality>>(`${path}/${id}/mortalities`, {
      params,
    });
    return data;
  },

  // Web: batchServices.recordMortality → /api/bioProduction/batches/{id}/mortalities → POST /bio-production/batches/{id}/mortalities.
  async recordMortality({ id, ...body }: BatchId & MortalityPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/mortalities`, body);
    return data;
  },

  // Web: batchServices.updateMortality → /api/bioProduction/batches/{id}/mortalities/{eventId} → PUT /bio-production/batches/{id}/mortalities/{eventId}.
  async updateMortality({
    id,
    eventId,
    ...body
  }: BatchId & { eventId: number } & MortalityPayload) {
    const { data } = await api.put<BioMessage>(`${path}/${id}/mortalities/${eventId}`, body);
    return data;
  },

  // Web: batchServices.deleteMortality → /api/bioProduction/batches/{id}/mortalities/{eventId} → DELETE /bio-production/batches/{id}/mortalities/{eventId}.
  async deleteMortality({ id, eventId }: BatchId & { eventId: number }) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}/mortalities/${eventId}`);
    return data;
  },

  // Web: batchServices.getWriteOffPreview → /api/bioProduction/batches/{id}/mortality-writeoff-preview → GET /bio-production/batches/{id}/mortality-writeoff-preview.
  async writeOffPreview(id: number) {
    const { data } = await api.get<WriteOffPreview>(`${path}/${id}/mortality-writeoff-preview`);
    return data;
  },

  // Web: batchServices.writeOffMortality → /api/bioProduction/batches/{id}/mortality-writeoffs → POST /bio-production/batches/{id}/mortality-writeoffs.
  async writeOffMortality({ id, ...body }: BatchId & WriteOffPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/mortality-writeoffs`, body);
    return data;
  },

  // ---- Weights and measurements ----

  // Web: batchServices.recordWeightSampling → /api/bioProduction/batches/{id}/weight-samplings → POST /bio-production/batches/{id}/weight-samplings.
  async recordWeightSampling({ id, ...body }: BatchId & WeightSamplingPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/weight-samplings`, body);
    return data;
  },

  // WeightsTable: how many warnings each weighing carries, in one call.
  // Web: batchServices.weightChecks → /api/bioProduction/batches/{id}/weight-checks → GET /bio-production/batches/{id}/weight-checks.
  async weightChecks(id: number) {
    const { data } = await api.get<BatchWeightChecks>(`${path}/${id}/weight-checks`);
    return data;
  },

  // WeightCheckHint: nothing is saved by looking.
  // Web: batchServices.weightCheck → /api/bioProduction/batches/{id}/weight-check → GET /bio-production/batches/{id}/weight-check.
  async weightCheck({ id, ...params }: WeightCheckParams) {
    const { data } = await api.get<{ analysis: WeightCheck }>(`${path}/${id}/weight-check`, {
      params,
    });
    return data;
  },

  // Web: batchServices.measurementTrend → /api/bioProduction/batches/{id}/measurement-trend → GET /bio-production/batches/{id}/measurement-trend.
  async measurementTrend(id: number, parameterId: number) {
    const { data } = await api.get<BatchMeasurementTrend>(`${path}/${id}/measurement-trend`, {
      params: { parameter_id: parameterId },
    });
    return data;
  },

  // ---- Inputs and costs ----

  // Web: batchServices.getInputs → /api/bioProduction/batches/{id}/inputs → GET /bio-production/batches/{id}/inputs.
  async inputs(id: number, params: PagedParams = {}) {
    const { data } = await api.get<PagedBatchList<BatchInput>>(`${path}/${id}/inputs`, {
      params,
    });
    return data;
  },

  // Web: batchServices.recordInput → /api/bioProduction/batches/{id}/inputs → POST /bio-production/batches/{id}/inputs.
  async recordInput({ id, ...body }: BatchId & InputPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/inputs`, body);
    return data;
  },

  // Web: batchServices.updateInput → /api/bioProduction/batches/{id}/inputs/{eventId} → PUT /bio-production/batches/{id}/inputs/{eventId}.
  async updateInput({ id, eventId, ...body }: BatchId & { eventId: number } & InputPayload) {
    const { data } = await api.put<BioMessage>(`${path}/${id}/inputs/${eventId}`, body);
    return data;
  },

  // Web: batchServices.deleteInput → /api/bioProduction/batches/{id}/inputs/{eventId} → DELETE /bio-production/batches/{id}/inputs/{eventId}.
  async deleteInput({ id, eventId }: BatchId & { eventId: number }) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}/inputs/${eventId}`);
    return data;
  },

  // Web: batchServices.getExpenses → /api/bioProduction/batches/{id}/expenses → GET /bio-production/batches/{id}/expenses.
  async expenses(id: number, params: PagedParams = {}) {
    const { data } = await api.get<PagedBatchList<BatchExpense>>(`${path}/${id}/expenses`, {
      params,
    });
    return data;
  },

  // Web: batchServices.addExpense → /api/bioProduction/batches/{id}/expenses → POST /bio-production/batches/{id}/expenses.
  async addExpense({ id, ...body }: BatchId & ExpensePayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/expenses`, body);
    return data;
  },

  // Web: batchServices.deleteExpense → /api/bioProduction/batches/{id}/expenses/{expenseId} → DELETE /bio-production/batches/{id}/expenses/{expenseId}.
  async deleteExpense({ id, expenseId }: BatchId & { expenseId: number }) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}/expenses/${expenseId}`);
    return data;
  },

  // ---- Harvests, produce and closing ----

  // Web: batchServices.harvest → /api/bioProduction/batches/{id}/harvests → POST /bio-production/batches/{id}/harvests.
  async harvest({ id, ...body }: BatchId & HarvestPayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/harvests`, body);
    return data;
  },

  // Web: batchServices.updateHarvest → /api/bioProduction/batches/{id}/harvests/{harvestId} → PUT /bio-production/batches/{id}/harvests/{harvestId}.
  async updateHarvest({
    id,
    harvestId,
    ...body
  }: BatchId & { harvestId: number } & HarvestPayload) {
    const { data } = await api.put<BioMessage>(`${path}/${id}/harvests/${harvestId}`, body);
    return data;
  },

  // Web: batchServices.deleteHarvest → /api/bioProduction/batches/{id}/harvests/{harvestId} → DELETE /bio-production/batches/{id}/harvests/{harvestId}.
  async deleteHarvest({ id, harvestId }: BatchId & { harvestId: number }) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}/harvests/${harvestId}`);
    return data;
  },

  // Web: batchServices.getProduce → /api/bioProduction/batches/{id}/produce → GET /bio-production/batches/{id}/produce.
  async produce(id: number, params: PagedParams = {}) {
    const { data } = await api.get<PagedBatchList<BatchProduce>>(`${path}/${id}/produce`, {
      params,
    });
    return data;
  },

  // ProduceDialog: what a collection on that date would cost.
  // Web: batchServices.getProduceCostPreview → /api/bioProduction/batches/{id}/produce-cost-preview → GET /bio-production/batches/{id}/produce-cost-preview.
  async produceCostPreview(id: number, date: string) {
    const { data } = await api.get<ProduceCostPreview>(`${path}/${id}/produce-cost-preview`, {
      params: { date },
    });
    return data;
  },

  // Web: batchServices.collectProduce → /api/bioProduction/batches/{id}/produce → POST /bio-production/batches/{id}/produce.
  async collectProduce({ id, ...body }: BatchId & ProducePayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/produce`, body);
    return data;
  },

  // Web: batchServices.updateProduce → /api/bioProduction/batches/{id}/produce/{collectionId} → PUT /bio-production/batches/{id}/produce/{collectionId}.
  async updateProduce({
    id,
    collectionId,
    ...body
  }: BatchId & { collectionId: number } & ProducePayload) {
    const { data } = await api.put<BioMessage>(`${path}/${id}/produce/${collectionId}`, body);
    return data;
  },

  // Web: batchServices.deleteProduce → /api/bioProduction/batches/{id}/produce/{collectionId} → DELETE /bio-production/batches/{id}/produce/{collectionId}.
  async deleteProduce({ id, collectionId }: BatchId & { collectionId: number }) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}/produce/${collectionId}`);
    return data;
  },

  // Web: batchServices.close → /api/bioProduction/batches/{id}/close → POST /bio-production/batches/{id}/close.
  async close({ id, ...body }: BatchId & ClosePayload) {
    const { data } = await api.post<BioMessage>(`${path}/${id}/close`, body);
    return data;
  },

  // ---- Summary tab ----

  // Web: batchServices.getSummary → /api/bioProduction/batches/{id}/summary → GET /bio-production/batches/{id}/summary.
  async summary(id: number) {
    const { data } = await api.get<BatchSummary>(`${path}/${id}/summary`);
    return data;
  },

  // BatchSummary sends { days } (30, 60, 90 or 'cycle'); FeedGuide sends { days: 1 }.
  // Web: batchServices.getFeedProjection → /api/bioProduction/batches/{id}/feed-projection → GET /bio-production/batches/{id}/feed-projection.
  async feedProjection(id: number, params: { days?: FeedHorizon } = {}) {
    const { data } = await api.get<FeedProjectionData>(`${path}/${id}/feed-projection`, {
      params,
    });
    return data;
  },
};
