// Port of live-repo sms/sms-services.js. Every web route under src/app/api/sms passes the request
// through unchanged to the backend path of the same name.

import { api } from '../../client';
import type {
  SmsBalance,
  SmsBulkSendPayload,
  SmsBulkSendResponse,
  SmsEmployeeSearchParams,
  SmsEmployeeSearchResult,
  SmsListPage,
  SmsListParams,
  SmsListResponse,
  SmsMessage,
  SmsSendPayload,
  SmsSendResponse,
  SmsTransaction,
} from './types';

// Web pages these lists by `total` alone, so the page count is worked out from it.
const toPage = <T>(result: SmsListResponse<T>, { page, limit }: SmsListParams): SmsListPage<T> => ({
  data: Array.isArray(result?.data) ? result.data : [],
  current_page: page,
  last_page: typeof result?.total === 'number' ? Math.ceil(result.total / limit) : undefined,
});

export const smsApi = {
  // Web: smsServices.getBalance → /api/sms/balance → GET /sms/balance.
  async balance() {
    const { data } = await api.get<SmsBalance>('/sms/balance');
    return data;
  },

  // Web: smsServices.getMessages → /api/sms/messages → GET /sms/messages?page&limit.
  async messages({ page, limit }: SmsListParams) {
    const { data } = await api.get<SmsListResponse<SmsMessage>>('/sms/messages', {
      params: { page, limit },
    });
    return toPage(data, { page, limit });
  },

  // Web: smsServices.getTransactions → /api/sms/transactions → GET /sms/transactions?page&limit.
  async transactions({ page, limit }: SmsListParams) {
    const { data } = await api.get<SmsListResponse<SmsTransaction>>('/sms/transactions', {
      params: { page, limit },
    });
    return toPage(data, { page, limit });
  },

  // Web: smsServices.send → /api/sms/send → POST /sms/send (body { recipients, body }).
  async send(payload: SmsSendPayload) {
    const { data } = await api.post<SmsSendResponse>('/sms/send', payload);
    return data;
  },

  // Web: smsServices.bulkSend → /api/sms/bulk-send → POST /sms/bulk-send (body { group_ids,
  // stakeholder_ids, all_stakeholders, employee_ids, all_employees, recipients, body }).
  async bulkSend(payload: SmsBulkSendPayload) {
    const { data } = await api.post<SmsBulkSendResponse>('/sms/bulk-send', payload);
    return data;
  },

  // Web: smsServices.searchEmployees → /api/humanResources/employees → GET /employees (the query
  // as given: gender, department_ids[], cost_center_ids[] and limit; empty ones left out).
  async searchEmployees(params: SmsEmployeeSearchParams) {
    const { data } = await api.get<SmsEmployeeSearchResult>('/employees', { params });
    return data;
  },
};
