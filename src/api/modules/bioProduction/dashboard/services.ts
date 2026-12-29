// Port of dashboardServices in live-repo bioProduction/bio-production-services.js. The BFF
// (api/bioProduction/dashboard, dashboard/trend, dashboard/feed-projection) forwards the query
// unchanged to /bio-production/dashboard....

import { api } from '../../../client';
import type {
  BioDashboard,
  BioDashboardFeedProjectionParams,
  BioDashboardParams,
  BioTrendParams,
  FeedProjectionData,
  TrendPeriod,
} from '../types';

const path = '/bio-production/dashboard';

export const bioDashboardApi = {
  // Web: dashboardServices.get → /api/bioProduction/dashboard → GET /bio-production/dashboard.
  async get(params: BioDashboardParams) {
    const { data } = await api.get<BioDashboard>(path, { params });
    return data;
  },

  // TrendCard: the dashboard's params plus metric and aggregate_by.
  // Web: dashboardServices.trend → /api/bioProduction/dashboard/trend → GET /bio-production/dashboard/trend.
  async trend(params: BioTrendParams) {
    const { data } = await api.get<{ periods: TrendPeriod[] }>(`${path}/trend`, { params });
    return data;
  },

  // Web: dashboardServices.feedProjection → /api/bioProduction/dashboard/feed-projection → GET /bio-production/dashboard/feed-projection.
  async feedProjection(params: BioDashboardFeedProjectionParams) {
    const { data } = await api.get<FeedProjectionData>(`${path}/feed-projection`, { params });
    return data;
  },
};
