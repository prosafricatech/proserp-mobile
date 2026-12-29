// Port of live-repo audits/audit-services.ts (web BFF group /api/audits, passthrough routes):
// the organization activity trail, the auth trail, their filter options, one entry and a
// record's history. Answers are returned as the backend sends them, like web; the page reads
// the loose list shape (see screens/audits/auditHelpers.ts).
// Not ported: getRequestTrail (GET /audits/request/{request_id}), which no web page calls. The
// ProsControl (platform) audit trail is a separate web page and is not part of this module.

import { api } from '../../client';
import type {
  AuditFilterOptions,
  AuditHistoryResponse,
  AuditListResponse,
  AuditQueryParams,
  AuditRow,
} from './types';

// WEB-QUIRK: web's toEndOfDay() appends " 23:59:59" to whatever `to` holds. The page already
// sends the end of the day as an ISO string, so the backend gets e.g.
// "2026-12-24T20:59:59.999Z 23:59:59". Sent exactly as web sends it.
const toEndOfDay = (date?: string) => (date ? `${date} 23:59:59` : undefined);

// Web buildParams(): `to` as above, then every empty, undefined or null param left out.
const buildParams = (params: AuditQueryParams = {}) => {
  const built: Record<string, string | number | null | undefined> = {
    ...params,
    to: toEndOfDay(params.to),
  };

  Object.keys(built).forEach((key) => {
    if (built[key] === '' || built[key] === undefined || built[key] === null) {
      delete built[key];
    }
  });

  return built;
};

export const auditTrailApi = {
  // The Organization Activity tab.
  // Web: getList → /api/audits → GET /audits.
  async list(params: AuditQueryParams) {
    const { data } = await api.get<AuditListResponse>('/audits', {
      params: buildParams(params),
    });
    return data;
  },

  // The Auth Trail tab (same params).
  // Web: getAuthTrail → /api/audits/auth-trail → GET /audits/auth-trail.
  async authTrail(params: AuditQueryParams) {
    const { data } = await api.get<AuditListResponse>('/audits/auth-trail', {
      params: buildParams(params),
    });
    return data;
  },

  // The Action (`events`) and Resource (`resources`) filter options.
  // Web: getFilterOptions → /api/audits/filter-options → GET /audits/filter-options.
  async filterOptions() {
    const { data } = await api.get<AuditFilterOptions | null>('/audits/filter-options');
    return data;
  },

  // One entry. An auth trail entry lives in the core schema, so web asks with core=1.
  // Web: getOne → /api/audits/{id} → GET /audits/{id}.
  async entry(id: string, options: { core?: boolean } = {}) {
    const { data } = await api.get<AuditRow | null>(`/audits/${id}`, {
      params: options.core ? { core: 1 } : undefined,
    });
    return data;
  },

  // A record's history (the page sends no params).
  // Web: getHistory → /api/audits/history/{resource}/{id} → GET /audits/history/{resource}/{id}.
  async history(resource: string, id: string) {
    const { data } = await api.get<AuditHistoryResponse | null>(
      `/audits/history/${resource}/${id}`
    );
    return data;
  },
};
