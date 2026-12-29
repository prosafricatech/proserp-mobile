// Port of live-repo pos/priceLists/PriceListType.tsx.
export type PriceListUnit = {
  id: number;
  name?: string;
  unit_symbol?: string;
  symbol?: string;
  conversion_factor?: number;
};

export type PriceListProduct = {
  id: number;
  name: string;
  type?: string;
  vat_exempted?: boolean;
  is_fuel?: boolean;
  thumbnail?: string | null;
  main_photo?: { full_path?: string } | null;
  primary_unit?: PriceListUnit;
  secondary_units?: PriceListUnit[];
};

export type PriceListSalesOutlet = {
  id: number | string;
  name: string;
  address?: string | null;
  status?: string;
  type?: string;
};

export type PriceListItem = {
  id?: number;
  price_list_id?: number;
  product_id?: number;
  unit_symbol?: string;
  measurement_unit_id?: number;
  conversion_factor?: number;
  price: number;
  bottom_cap: number;
  measurement_unit?: { id?: number; name?: string; symbol?: string } | null;
  product: PriceListProduct;
  sales_outlets?: PriceListSalesOutlet[];
};

export type PriceList = {
  id: number;
  effective_date: string;
  narration: string | null;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  items: PriceListItem[];
  // GET /price_list/{id} flags fuel station price lists (PriceListPDF hides "Bottom Cap").
  is_fuel_price_list?: boolean;
};

// Body of POST /price_list and PUT /price_list/{id}: what web's PriceListForm submits.
export type PriceListPayload = {
  id?: number;
  effective_date: string;
  narration?: string;
  sales_outlets: PriceListSalesOutlet[];
  cost_center_id?: number | null;
  store_id?: number | null;
  items: {
    product_id?: number;
    sales_outlet_ids: (number | string)[];
    price: number;
    measurement_unit_id?: number;
    bottom_cap: number;
  }[];
};

export type PriceListPage = {
  data: PriceList[];
  total?: number;
  current_page?: number;
  last_page?: number;
};

export type PriceListMutationResponse = { message?: string; data?: unknown };
