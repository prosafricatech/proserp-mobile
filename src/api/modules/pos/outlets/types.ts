// Port of live-repo pos/outlet/OutletType.tsx (outlet list/form shape).
export type OutletLedger = {
  id: number;
  name: string;
  code?: string | null;
  currency?: { code?: string } | null;
};

export type OutletCounter = {
  id?: number;
  name: string;
  ledger_ids: number[];
  description?: string | null;
  // GET /sales_outlet returns each counter with its ledgers; the form edits their ids.
  ledgers?: OutletLedger[];
};

export type OutletStore = { id: number; name: string; children?: OutletStore[] };
export type OutletUser = { id: number; name: string };
export type OutletProject = { id: number; name: string; projectNo?: string };
export type OutletProductCategory = { id: number; name: string };

export type Outlet = {
  id?: number | string;
  name: string;
  address?: string;
  type?: string;
  status?: string;
  users: OutletUser[];
  stores: OutletStore[];
  counters: OutletCounter[];
  project_id?: number | null;
  project?: OutletProject | null;
  product_categories?: OutletProductCategory[];
  cost_center?: { id: number; name: string } | null;
};

// Body of POST /sales_outlet and PUT /sales_outlet/{id}: the web form values plus user_ids.
export type OutletPayload = {
  id?: number | string;
  name: string;
  address?: string;
  type: string;
  users: OutletUser[];
  user_ids: (number | string)[];
  stores: OutletStore[];
  counters: OutletCounter[];
  project_id?: number | null;
  product_categories?: OutletProductCategory[];
};

export type OutletMutationResponse = { message?: string; data?: unknown };

export type PaginatedOutletResponse = {
  data: Outlet[];
  current_page?: number;
  total?: number;
  last_page?: number;
};

// One row of GET /projects (web ProjectSelector option).
export type ProjectOption = { id: number; name: string; projectNo?: string };
