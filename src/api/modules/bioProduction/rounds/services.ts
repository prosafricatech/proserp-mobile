// Port of roundServices in live-repo bioProduction/bio-production-services.js (Daily Records).
// The BFF (api/bioProduction/rounds and rounds/[...path], lib/utils/bioProductionProxy.ts)
// forwards everything beneath /api/bioProduction/rounds unchanged to /bio-production/rounds.

import type { QueuedRequest } from '../../../../lib/offline/outbox/types';
import { api } from '../../../client';
import type {
  ActivityRoundPayload,
  BioMessage,
  BioPage,
  CostRoundPayload,
  FeedingRoundPayload,
  HarvestRoundPayload,
  MeasurementRoundPayload,
  MortalityRoundPayload,
  ProduceRoundPayload,
  RoundBatchesParams,
  RoundBatchRow,
  RoundListParams,
  RoundRecord,
  RoundSaved,
  SpreadCostPayload,
  SpreadCostResult,
  WeighingRoundPayload,
} from '../types';

const path = '/bio-production/rounds';

/**
 * The three records the outbox may keep on the device and send later (Hatua 12, user decision
 * 2026-12-23: measurement, activity and weight-sample rounds). A screen hands the request to
 * `outbox.submit`; the save functions below send the same request, so each URL is written once.
 */
export const roundRequests = {
  // Web: roundServices.saveMeasurement → /api/bioProduction/rounds/measurements → POST /bio-production/rounds/measurements.
  measurements: (body: MeasurementRoundPayload): QueuedRequest => ({
    method: 'POST',
    url: `${path}/measurements`,
    data: body,
  }),

  // Web: roundServices.saveActivity → /api/bioProduction/rounds/activities → POST /bio-production/rounds/activities.
  activities: (body: ActivityRoundPayload): QueuedRequest => ({
    method: 'POST',
    url: `${path}/activities`,
    data: body,
  }),

  // Web: roundServices.saveWeighing → /api/bioProduction/rounds/weights → POST /bio-production/rounds/weights.
  weights: (body: WeighingRoundPayload): QueuedRequest => ({
    method: 'POST',
    url: `${path}/weights`,
    data: body,
  }),
};

// Sends a queueable request now (online, without the outbox).
async function send(request: QueuedRequest) {
  const { data } = await api.post<RoundSaved>(request.url, request.data);
  return data;
}

export const roundsApi = {
  // ---- Lists and records ----

  // RoundRecords: page (default 1), limit (default 10), kind, farm_id, from, to and keyword.
  // Web: roundServices.getList → /api/bioProduction/rounds → GET /bio-production/rounds.
  async list({ page = 1, limit = 10, ...params }: RoundListParams) {
    const { data } = await api.get<BioPage<RoundRecord>>(path, {
      params: { page, limit, ...params },
    });
    return data;
  },

  // A record with its lines (RoundView, and the forms before an edit).
  // Web: roundServices.get → /api/bioProduction/rounds/{id} → GET /bio-production/rounds/{id}.
  async get(id: number) {
    const { data } = await api.get<RoundRecord>(`${path}/${id}`);
    return data;
  },

  // A refusal can carry row_errors.
  // Web: roundServices.delete → /api/bioProduction/rounds/{id} → DELETE /bio-production/rounds/{id}.
  async remove(id: number) {
    const { data } = await api.delete<BioMessage>(`${path}/${id}`);
    return data;
  },

  // The farm's open batches with live counts; kind 'produce' gives bearer batches only, kind
  // 'activity' adds each batch's due stage activities, product_id keeps the batches whose
  // species yields that product.
  // Web: roundServices.getBatches → /api/bioProduction/rounds/batches → GET /bio-production/rounds/batches.
  async batches(farmId: number, params: RoundBatchesParams = {}) {
    const { data } = await api.get<RoundBatchRow[]>(`${path}/batches`, {
      params: { farm_id: farmId, ...params },
    });
    return data;
  },

  // How an amount would be shared over the open batches of a farm or group; nothing is saved.
  // Web: roundServices.spreadCost → /api/bioProduction/rounds/costs/spread → POST /bio-production/rounds/costs/spread.
  async spreadCost(payload: SpreadCostPayload) {
    const { data } = await api.post<SpreadCostResult>(`${path}/costs/spread`, payload);
    return data;
  },

  // ---- New records ----

  // Web: roundServices.saveFeeding → /api/bioProduction/rounds/feeding → POST /bio-production/rounds/feeding.
  async saveFeeding(payload: FeedingRoundPayload) {
    const { data } = await api.post<RoundSaved>(`${path}/feeding`, payload);
    return data;
  },

  // Web: roundServices.saveMortality → /api/bioProduction/rounds/mortality → POST /bio-production/rounds/mortality.
  async saveMortality(payload: MortalityRoundPayload) {
    const { data } = await api.post<RoundSaved>(`${path}/mortality`, payload);
    return data;
  },

  // Web: roundServices.saveWeighing → /api/bioProduction/rounds/weights → POST /bio-production/rounds/weights.
  async saveWeighing(payload: WeighingRoundPayload) {
    return send(roundRequests.weights(payload));
  },

  // Web: roundServices.saveHarvest → /api/bioProduction/rounds/harvests → POST /bio-production/rounds/harvests.
  async saveHarvest(payload: HarvestRoundPayload) {
    const { data } = await api.post<RoundSaved>(`${path}/harvests`, payload);
    return data;
  },

  // Web: roundServices.saveProduce → /api/bioProduction/rounds/produce → POST /bio-production/rounds/produce.
  async saveProduce(payload: ProduceRoundPayload) {
    const { data } = await api.post<RoundSaved>(`${path}/produce`, payload);
    return data;
  },

  // Web: roundServices.saveMeasurement → /api/bioProduction/rounds/measurements → POST /bio-production/rounds/measurements.
  async saveMeasurement(payload: MeasurementRoundPayload) {
    return send(roundRequests.measurements(payload));
  },

  // Web: roundServices.saveActivity → /api/bioProduction/rounds/activities → POST /bio-production/rounds/activities.
  async saveActivity(payload: ActivityRoundPayload) {
    return send(roundRequests.activities(payload));
  },

  // The answer carries paymentNo when pay_now posted a payment.
  // Web: roundServices.saveCost → /api/bioProduction/rounds/costs → POST /bio-production/rounds/costs.
  async saveCost(payload: CostRoundPayload) {
    const { data } = await api.post<RoundSaved>(`${path}/costs`, payload);
    return data;
  },

  // ---- Corrections of a saved record (online only) ----

  // Web: roundServices.updateFeeding → /api/bioProduction/rounds/{id}/feeding → PUT /bio-production/rounds/{id}/feeding.
  async updateFeeding(id: number, payload: FeedingRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/feeding`, payload);
    return data;
  },

  // Web: roundServices.updateMortality → /api/bioProduction/rounds/{id}/mortality → PUT /bio-production/rounds/{id}/mortality.
  async updateMortality(id: number, payload: MortalityRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/mortality`, payload);
    return data;
  },

  // Web: roundServices.updateWeighing → /api/bioProduction/rounds/{id}/weights → PUT /bio-production/rounds/{id}/weights.
  async updateWeighing(id: number, payload: WeighingRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/weights`, payload);
    return data;
  },

  // Web: roundServices.updateHarvest → /api/bioProduction/rounds/{id}/harvests → PUT /bio-production/rounds/{id}/harvests.
  async updateHarvest(id: number, payload: HarvestRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/harvests`, payload);
    return data;
  },

  // Web: roundServices.updateProduce → /api/bioProduction/rounds/{id}/produce → PUT /bio-production/rounds/{id}/produce.
  async updateProduce(id: number, payload: ProduceRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/produce`, payload);
    return data;
  },

  // Web: roundServices.updateMeasurement → /api/bioProduction/rounds/{id}/measurements → PUT /bio-production/rounds/{id}/measurements.
  async updateMeasurement(id: number, payload: MeasurementRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/measurements`, payload);
    return data;
  },

  // Web: roundServices.updateActivity → /api/bioProduction/rounds/{id}/activities → PUT /bio-production/rounds/{id}/activities.
  async updateActivity(id: number, payload: ActivityRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/activities`, payload);
    return data;
  },

  // Web: roundServices.updateCost → /api/bioProduction/rounds/{id}/costs → PUT /bio-production/rounds/{id}/costs.
  async updateCost(id: number, payload: CostRoundPayload) {
    const { data } = await api.put<RoundSaved>(`${path}/${id}/costs`, payload);
    return data;
  },
};
