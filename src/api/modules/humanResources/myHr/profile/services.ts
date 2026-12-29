import { api } from '../../../../client';
import type { MyHrContract } from '../contracts/services';

// Port of live-repo humanResourcesServices.myHrProfile (BFF: myHr/profile).

export type MyHrPrimaryBankAccount = {
  id: number;
  bank_id?: number;
  bank?: { id: number; name: string; short_name?: string; swift_code?: string };
  bank_name?: string;
  branch?: string;
  account_number: string;
  account_name: string;
  swift_code?: string;
  is_primary?: boolean;
};

export type MyHrProfile = {
  id: number;
  employee_number?: string | null;
  first_name?: string;
  last_name?: string;
  gender?: string | null;
  date_of_birth?: string | null;
  national_id?: string | null;
  passport_number?: string | null;
  phone_number?: string | null;
  email?: string | null;
  address?: string | null;
  department?: { id: number; name: string } | null;
  cost_center?: { id: number; name: string } | null;
  employment_type?: string | null;
  join_date?: string | null;
  active_contract: MyHrContract | null;
  primary_bank_account: MyHrPrimaryBankAccount | null;
};

export const myHrProfileApi = {
  // Web: myHrProfile → /api/humanResources/myHr/profile → GET /me/employee.
  async profile() {
    const { data } = await api.get<MyHrProfile>('/me/employee');
    return data;
  },
};
