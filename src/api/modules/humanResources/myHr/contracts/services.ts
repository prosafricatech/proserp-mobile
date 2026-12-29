import { api } from '../../../../client';
import type { MyHrListParams, MyHrPage } from '../types';

// Port of live-repo humanResourcesServices.myHrContracts (BFF: myHr/contracts).

export type MyHrDesignation = {
  id: number;
  title: string;
  code: string | null;
  description: string | null;
};

export type MyHrContract = {
  id: number;
  employee_id: number;
  designation_id: number;
  contract_type: string;
  start_date: string;
  end_date: string | null;
  probation_end_date: string | null;
  basic_salary: number;
  status: string;
  remarks: string | null;
  designation: MyHrDesignation | null;
};

export const myHrContractsApi = {
  // Web: myHrContracts → /api/humanResources/myHr/contracts → GET /me/contracts.
  async contracts(params: MyHrListParams) {
    const { data } = await api.get<MyHrPage<MyHrContract>>('/me/contracts', { params });
    return data;
  },
};
