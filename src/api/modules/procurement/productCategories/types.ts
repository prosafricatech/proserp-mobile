// Port of live-repo productAndServices/productCategories/ProductCategoryType.tsx.

type LedgerRef = { id: number; name: string };

export type ProductCategory = {
  id: number;
  name: string;
  parent_id: number | null;
  description?: string | null;
  income_ledger_id: number | null;
  expense_ledger_id: number | null;
  income_ledger?: LedgerRef | null;
  expense_ledger?: LedgerRef | null;
  parent?: { id: number; name: string } | null;
};

// One row of GET /product_category_options.
export type ProductCategoryOption = { id: number; name: string };

export type ProductCategoryPayload = {
  id?: number;
  name: string;
  parent_id: number | null;
  description?: string;
  income_ledger_id: number;
  expense_ledger_id: number;
};
