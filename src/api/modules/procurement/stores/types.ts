// Port of live-repo procurement/stores/storeTypes.ts. `children` is the sub-store tree that
// GET /stores/{id} returns (web StoreProfileProvider walks it to build storeArrays).
export type StoreUser = { id: number; name: string; email?: string };

export type Store = {
  id: number;
  name: string;
  alias?: string;
  description?: string;
  parent_id?: number | null;
  users?: StoreUser[];
  children?: Store[];
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
};

export type StoreFormData = {
  id?: number;
  name: string;
  alias?: string;
  description?: string;
  parent_id?: number | null;
  user_ids?: number[];
};

// Web store-services.js add/update/delete responses.
export type StoreMutationResponse = { message?: string; store?: Store };
