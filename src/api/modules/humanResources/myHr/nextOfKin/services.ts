import { api } from '../../../../client';
import type { MyHrListParams, MyHrPage } from '../types';

// Port of live-repo humanResourcesServices.myHrNextOfKin (BFF: myHr/nextOfKin).

export type MyHrNextOfKin = {
  id: number;
  employee_id: number;
  name: string;
  relationship: string;
  phone?: string;
  email?: string;
  address?: string;
  is_primary: boolean;
};

export const myHrNextOfKinApi = {
  // Web: myHrNextOfKin → /api/humanResources/myHr/nextOfKin → GET /me/next-of-kin.
  async nextOfKin(params: MyHrListParams) {
    const { data } = await api.get<MyHrPage<MyHrNextOfKin>>('/me/next-of-kin', { params });
    return data;
  },
};
