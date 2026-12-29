// Port of live-repo procurement/rfqs/rfq-types.ts, plus the fields the response view dialog
// reads from GET /rfq-responses/{id} (requested_quantity, amount, product, measurement_unit).

export type RFQUnit = {
  id: number;
  name?: string;
  unit_symbol?: string;
  symbol?: string;
  allows_fractional?: boolean;
};

export type RFQItemProduct = {
  id: number;
  name?: string;
  item_name?: string;
  type?: string;
  measurement_unit_id?: number;
  primary_unit?: RFQUnit;
  measurement_unit?: { id: number; name?: string; symbol?: string; unit_symbol?: string };
  secondary_units?: RFQUnit[];
};

export type RFQItem = {
  id?: number;
  product_id?: number;
  unit_symbol?: string;
  product?: RFQItemProduct;
  measurement_unit_id?: number;
  measurement_unit?: { id: number; name?: string; symbol?: string };
  quantity?: number;
  remarks?: string;
};

export type RFQStakeholder = {
  id: number;
  name: string;
  phone?: string | null;
  email?: string | null;
  tin?: string | null;
  vrn?: string | null;
  address?: string | null;
  status?: 'pending' | 'responded' | string;
  sent_at?: string | null;
};

export type RFQCurrency = {
  id: number;
  name: string;
  code: string;
  symbol: string;
  exchangeRate?: number;
};

export type RFQResponseItem = {
  id?: number;
  rfq_item_id: number;
  quantity: number;
  rate: number;
  vat_percentage?: number;
  delivery_date?: string | null;
  remarks?: string;
  amount?: number;
  requested_quantity?: number;
  product?: { id: number; name?: string; item_name?: string };
  measurement_unit?: { id: number; name?: string; symbol?: string };
};

export type RFQResponse = {
  id?: number;
  stakeholder_id?: number;
  stakeholder?: RFQStakeholder;
  currency_id?: number;
  currency?: RFQCurrency;
  exchange_rate: number;
  response_date: string;
  validity_date: string;
  remarks?: string;
  status?: string;
  has_purchase_orders?: boolean;
  items: RFQResponseItem[];
};

export type RFQQuote = {
  id: number;
  stakeholder: { id: number; name: string };
  quantity: number;
  rate: number;
  vat_percentage?: number;
  delivery_date?: string | null;
  amount: number;
  awarded_quantity: number;
  unawarded_quantity: number;
};

export type RFQComparisonItem = {
  id: number;
  product: { id: number; item_name?: string; name?: string };
  measurement_unit?: { id: number; name?: string; symbol?: string };
  quantity: number;
  quotes: RFQQuote[];
};

export type RFQComparison = {
  id: number;
  rfqNo?: string;
  items: RFQComparisonItem[];
};

export type RFQ = {
  id?: number;
  rfqNo?: string;
  rfq_date: string;
  response_deadline: string;
  reference?: string;
  remarks?: string;
  status?: string;
  requisition_approval_id?: number | null;
  requisition_approval?: unknown;
  creator?: { id: number; name: string };
  // The list rows only carry the counts; GET /rfqs/{id} adds the items.
  items?: RFQItem[];
  stakeholders?: RFQStakeholder[];
  stakeholders_count?: number;
  responses_count?: number;
  items_count?: number;
  responses?: RFQResponse[];
};

export type RFQListRow = RFQ & {
  id: number;
  creator?: { id: number; name: string; email?: string; phone?: string };
};

// Body RFQDialogForm sends to POST /rfqs and PUT /rfqs/{id}.
export type RFQPayload = {
  id?: number;
  rfq_date?: string;
  response_deadline?: string;
  reference?: string;
  remarks?: string;
  status: string;
  requisition_approval_id: number | null;
  stakeholder_ids: number[];
  items: {
    product_id?: number;
    measurement_unit_id?: number;
    quantity: number;
    remarks: string;
  }[];
};

// Body RFQResponsesForm sends to POST /rfqs/{id}/responses and PUT /rfq-responses/{id}.
export type RFQResponsePayload = {
  id?: number;
  rfq_id: number;
  response_date?: string;
  validity_date?: string;
  status: string;
  stakeholder_id?: number;
  currency_id?: number;
  exchange_rate: number;
  remarks?: string;
  items: {
    rfq_item_id: number;
    quantity: number;
    rate: number;
    vat_percentage: number;
    remarks: string;
    delivery_date?: string;
  }[];
};
