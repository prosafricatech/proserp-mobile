// Port of the bank-file-format calls in live-repo humanResourcesServices.js. Web goes through
// /api/humanResources/bankFileFormats/**; those BFF routes forward to /bank-file-formats.
import { api } from '../../../client';
import type { BankFileFormatDetail, BankFileFormatOption } from './types';

export const bankFileApi = {
  async formats() {
    const { data } = await api.get<BankFileFormatOption[]>('/bank-file-formats');
    return data;
  },
  async formatSettings(code: string) {
    const { data } = await api.get<BankFileFormatDetail>(`/bank-file-formats/${code}`);
    return data;
  },
  async saveFormatSettings(code: string, settings: Record<string, string>) {
    const { data } = await api.put<{ message?: string }>(`/bank-file-formats/${code}`, {
      settings,
    });
    return data;
  },
};
