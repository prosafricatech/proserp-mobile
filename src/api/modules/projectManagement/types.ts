// Port of the live-repo Project Management types (projects/ProjectTypes.tsx,
// projectCategories/ProjectCategoriesType.tsx, claims/ProjectClaimType.ts,
// certificatesTab/CertificateType.ts) plus the fields the web components read from each
// response. Web reads most fields defensively, so they are optional here too.
//
// Payload types list the fields web sends; `& Record<string, unknown>` lets a form send the
// rest of web's form values unchanged (web posts its whole react-hook-form state).

export type Message = { message?: string };

// Backend validation errors (web reads error.response.data.validation_errors on 400).
export type ValidationErrors = Record<string, string[] | string>;

export type MeasurementUnitRef = {
  id: number;
  name?: string;
  symbol?: string;
  unit_symbol?: string;
  conversion_factor?: number;
  allows_fractional?: boolean;
};

export type CurrencyRef = {
  id?: number;
  name?: string;
  code?: string;
  symbol?: string;
  exchangeRate?: number;
};

// ---------- Projects ----------

export type ProjectCategory = {
  id: number;
  name: string;
  description?: string | null;
};

export type ProjectCategoryPayload = {
  id?: number;
  name: string;
  description?: string | null;
} & Record<string, unknown>;

// The stores tab searches name, alias and description (web ProjectStoresList).
export type ProjectStore = {
  id: number;
  name: string;
  alias?: string | null;
  description?: string | null;
};

// GET /projects (list rows) and GET /projects/{id}.
export type Project = {
  id: number;
  projectNo?: string;
  name: string;
  reference?: string | null;
  description?: string | null;
  project_category_id?: number | null;
  client_id?: number | null;
  client?: { id: number; name?: string } | null;
  commencement_date?: string | null;
  completion_date?: string | null;
  stores?: ProjectStore[];
  // The project's own cost center: budgets, users (attach / detach) and documents hang off it.
  cost_center?: { id: number; name?: string; type?: string | null } | null;
};

// Web ProjectFormDialog defaultValues.
export type ProjectPayload = {
  id?: number;
  name: string;
  project_category_id?: number | null;
  client_id?: number | null;
  store_ids: number[];
  commencement_date?: string | null;
  completion_date?: string | null;
  reference?: string | null;
  description?: string | null;
} & Record<string, unknown>;

// GET /projects/{id}/users (web ProjectUsersListItem).
export type ProjectUser = {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  profile_pic?: string | null;
};

// GET /projects/{id}/dashboard-figures.
export type ProjectDashboardFigures = {
  contract_sum?: number;
  certified_revenue?: number;
  progressive_revenue?: number;
  gross_profit_to_date?: number;
  gross_profit_percentage?: number;
  budget?: number;
  cost_to_date?: number;
  remaining_budget?: number;
  committed_cost?: number;
  available_budget?: number;
  execution_percentage?: number;
  time_progress_percentage?: number;
};

// GET /projects/{id}/commitments.
export type ProjectCommitments = {
  committed_purchase_orders?: number;
  purchase_orders?: {
    id: number;
    order_no?: string;
    stakeholder?: string;
    order_date?: string;
    status?: string;
    inventory_amount?: number;
    received_amount?: number;
    paid_amount?: number;
    outstanding_amount?: number;
    currency?: string;
  }[];
  committed_stock_on_hand?: number;
  stock_on_hand?: { category_id?: number; category?: string; value?: number }[];
  committed_subcontracts?: number;
  subcontracts?: {
    project_subcontract_id?: number;
    subcontract_no?: string;
    subcontractor?: string;
    project_task_id?: number;
    task_name?: string;
    executed_quantity?: number;
    certified_quantity?: number;
    uncertified_quantity?: number;
    amount?: number;
    currency?: string;
  }[];
  process_approval_active?: boolean;
  committed_payments?: number;
  payments?: {
    id: number;
    requisition_no?: string;
    ledger?: string;
    requester?: string;
    date_required?: string;
    amount?: number;
    paid_amount?: number;
    unpaid_amount?: number;
    currency?: string;
  }[];
};

// ---------- WBS: timeline activities and tasks ----------

export type TaskDeliverableContribution = {
  id: number;
  description?: string;
  code?: string | null;
  contribution_percentage?: number;
};

// One task inside GET /projects/{id}/activities.
export type ProjectTask = {
  id: number;
  project_activity_id?: number;
  name: string;
  code?: string | null;
  description?: string | null;
  is_milestone?: number | boolean;
  quantity?: number;
  measurement_unit_id?: number;
  measurement_unit?: MeasurementUnitRef | null;
  start_date?: string;
  end_date?: string;
  number_of_days?: number;
  days_remaining?: number;
  percentage_time_elapsed?: number;
  executed_quantity?: number;
  executed_percentage?: number;
  weighted_percentage?: number | null;
  position_index?: number | null;
  project_deliverable_id?: number | null;
  handlers?: { id: number; name?: string }[];
  dependencies?: { id: number; name?: string }[];
  deliverables?: TaskDeliverableContribution[];
};

// GET /projects/{id}/activities returns the activity tree (raw array).
export type TimelineActivity = {
  id: number;
  parent_id?: number | null;
  name: string;
  code?: string | null;
  description?: string | null;
  start_date?: string;
  end_date?: string;
  number_of_days?: number;
  days_remaining?: number;
  percentage_time_elapsed?: number;
  executed_percentage?: number;
  weighted_percentage?: number | null;
  position_index?: number | null;
  tasks?: ProjectTask[];
  children?: TimelineActivity[];
};

export type TimelineActivityPayload = {
  id?: number | null;
  project_id: number;
  name: string;
  code?: string | null;
  description?: string | null;
  weighted_percentage?: number | null;
  parent_id?: number | null;
  position_index?: number | null;
} & Record<string, unknown>;

export type ProjectTaskPayload = {
  id?: number | null;
  project_id?: number;
  project_activity_id?: number;
  name: string;
  quantity?: number;
  measurement_unit_id?: number;
  start_date?: string;
  end_date?: string;
  weighted_percentage?: number;
  position_index?: number | null;
} & Record<string, unknown>;

// GET /project-tasks/{id}.
export type ProjectTaskDetails = ProjectTask & {
  unexecuted_quantity?: number;
  unsubcontracted_quantity?: number;
};

// GET /project-tasks/{id}/material-used rows. Aggregated rows (aggregated=true) are one per
// product, keyed by product_id (web primaryKey); the others are one per issue, keyed by id.
export type TaskMaterialUsed = {
  id?: number;
  product_id?: number;
  product_name?: string;
  date?: string;
  quantity?: number;
  budgeted_quantity?: number;
  measurement_unit?: string | MeasurementUnitRef | null;
};

// ---------- Deliverables ----------

export type Deliverable = {
  id: number;
  project_deliverable_group_id?: number | null;
  name?: string;
  code?: string | null;
  description: string;
  quantity?: number;
  measurement_unit_id?: number;
  measurement_unit?: MeasurementUnitRef | null;
  contract_rate?: number;
  amount?: number;
  currency_id?: number;
  currency?: CurrencyRef | null;
  exchange_rate?: number;
  weighted_percentage?: number | null;
  position_index?: number | null;
};

// GET /projects/{id}/deliverables returns the group tree (raw array).
export type DeliverableGroup = {
  id: number;
  parent_group_id?: number | null;
  name: string;
  code?: string | null;
  description?: string | null;
  weighted_percentage?: number | null;
  position_index?: number | null;
  contract_sum?: number;
  deliverables?: Deliverable[];
  children?: DeliverableGroup[];
};

export type DeliverableGroupPayload = {
  id?: number | null;
  project_id: number;
  name: string;
  code?: string | null;
  description?: string | null;
  weighted_percentage?: number | null;
  parent_group_id?: number | null;
  position_index?: number | null;
} & Record<string, unknown>;

export type DeliverablePayload = {
  id?: number | null;
  project_id?: number;
  project_deliverable_group_id?: number | null;
  description: string;
  quantity?: number;
  measurement_unit_id?: number;
  contract_rate?: number | null;
  // Web sends null for a cleared currency and exchange rate (DeliverablesForm).
  currency_id?: number | null;
  exchange_rate?: number | null;
  weighted_percentage?: number | null;
  position_index?: number | null;
} & Record<string, unknown>;

// GET /project-deliverables/{id}.
export type DeliverableDetails = Deliverable & {
  certified_percentage?: number;
  executed_percentage?: number;
  tasks?: {
    id: number;
    name?: string;
    code?: string | null;
    quantity?: number;
    measurement_unit?: MeasurementUnitRef | null;
    contribution_percentage?: number;
    executed_percentage?: number;
    percentage_time_elapsed?: number;
  }[];
};

// GET /project-deliverables/{id}/uncertified-quantity?as_at.
export type UncertifiedQuantity = { uncertified_quantity?: number };

// POST /project-deliverables/import-excel.
export type DeliverablesImportResult = Message & {
  imported?: number;
  skipped?: number;
  errors?: { row?: number; error?: string }[];
};

// ---------- Updates ----------

export type MaterialUsed = {
  id?: number;
  product_id?: number;
  product?: { id: number; name?: string } | null;
  store_id?: number;
  store?: { id: number; name?: string } | null;
  quantity?: number;
  measurement_unit_id?: number;
  measurement_unit?: MeasurementUnitRef | null;
  unit_symbol?: string;
  conversion_factor?: number;
  remarks?: string | null;
};

export type TaskExecution = {
  id?: number;
  project_task_id?: number;
  task?: ProjectTask | null;
  quantity_executed?: number;
  execution_date?: string;
  project_subcontract_id?: number | null;
  project_subcontract?: SubcontractOption | null;
  remarks?: string | null;
  unit_symbol?: string;
  material_used?: MaterialUsed[];
};

// GET /projects/{id}/updates rows and GET /project-updates/{id}. `description` is a JSON array
// of HTML strings.
export type ProjectUpdate = {
  id: number;
  update_date?: string;
  updated_at?: string;
  description?: string | null;
  task_executions?: TaskExecution[];
};

// Web UpdatesForm submit: { id, project_id, description: [html], tasks_executions, update_date }.
// The html is null when a new update's description was never typed (web sends [null]).
export type ProjectUpdatePayload = {
  id?: number | null;
  project_id: number;
  description: (string | null)[];
  tasks_executions: Record<string, unknown>[];
  update_date: string;
} & Record<string, unknown>;

// POST /project-updates may return the new update's id with the message.
export type ProjectUpdateMutationResponse = Message & { id?: number };

// ---------- Subcontracts ----------

export type Subcontract = {
  id: number;
  subcontractNo?: string;
  project_id?: number;
  project?: { id?: number; name?: string; description?: string | null } | null;
  subcontractor_id?: number;
  subcontractor?: { id?: number; name?: string; contact_info?: unknown } | null;
  store_id?: number | null;
  commencement_date?: string | null;
  completion_date?: string | null;
  currency_id?: number;
  currency?: CurrencyRef | null;
  exchange_rate?: number;
  contract_sum?: number;
  reference?: string | null;
  remarks?: string | null;
};

// Web SubcontractForm defaultValues (currency_id and exchange_rate default to 1). Web posts the
// form values as they are: a cleared currency or exchange rate goes as null.
export type SubcontractPayload = {
  id?: number | null;
  project_id: number;
  subcontractor_id?: number | null;
  store_id?: number | null;
  commencement_date?: string | null;
  completion_date?: string | null;
  currency_id: number | null;
  exchange_rate: number | null;
  reference?: string | null;
  remarks?: string | null;
} & Record<string, unknown>;

// GET /project-subcontract/{id}/tasks rows.
export type SubcontractTask = {
  id: number;
  project_subcontract_id?: number;
  project_task_id?: number;
  project_task?: {
    id: number;
    name?: string;
    measurement_unit?: MeasurementUnitRef | null;
    weighted_percentage?: number | null;
  } | null;
  expense_ledger_id?: number;
  quantity?: number;
  rate?: number;
  start_date?: string;
  end_date?: string;
  remarks?: string | null;
  executed_quantity?: number;
  executed_percentage?: number;
  percentage_time_elapsed?: number;
  unsubcontracted_quantity?: number;
};

// Web SubContractTasks posts its form values as they are (unset dates go as null, plus
// unsubcontracted_quantity).
export type SubcontractTaskPayload = {
  id?: number | null;
  project_subcontract_id?: number;
  project_task_id?: number | null;
  expense_ledger_id?: number | null;
  unsubcontracted_quantity?: number | null;
  quantity?: number | null;
  rate?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  remarks?: string | null;
} & Record<string, unknown>;

// GET /project-subcontract-tasks/{id}?as_at.
export type SubcontractTaskDetails = SubcontractTask & {
  uncertified_quantity?: number;
};

// GET /project-subcontract-options?project_id (the update form's subcontract picker).
export type SubcontractOption = {
  id: number;
  subcontractNo?: string;
  subcontractor?: { id?: number; name?: string } | null;
  store?: { id: number; name?: string } | null;
  // The task progress balance check reads each task's unexecuted quantity on the subcontract.
  tasks?: { project_task_id: number; unexecuted_quantity?: number }[];
};

// GET /project-subcontract/{id}/material-used rows.
export type MaterialIssuedListRow = {
  id?: number;
  date?: string;
  product_name?: string;
  quantity?: number;
  measurement_unit?: string | MeasurementUnitRef | null;
};

// GET /subcontractor-material-issued/{id}.
export type MaterialIssued = {
  id: number;
  issueNo?: string;
  proformaNo?: string;
  issue_date?: string;
  reference?: string | null;
  remarks?: string | null;
  creator?: { id?: number; name?: string } | null;
  subcontract?: {
    subcontractNo?: string;
    // The on-screen document also shows the project's description and the subcontractor's
    // contact info.
    project?: { id?: number; name?: string; description?: string | null } | null;
    subcontractor?: { id?: number; name?: string; contact_info?: unknown } | null;
  } | null;
  items?: {
    id: number;
    product?: { id?: number; name?: string } | null;
    quantity?: number;
    measurement_unit?: MeasurementUnitRef | null;
  }[];
};

// ---------- Approvals (claims and certificates share the shape) ----------

export type ApprovalChainLevel = {
  id: number;
  position_index?: number;
  label?: string;
  role?: { id?: number; name?: string };
  can_override?: boolean;
  can_finalize?: boolean;
};

export type ApprovalDecision = 'approved' | 'on hold' | 'rejected' | 'returned';

export type DocumentApproval = {
  id?: number;
  created_by?: number | string;
  approval_chain_level_id?: number;
  status?: ApprovalDecision;
  is_final?: boolean;
  is_superseded?: boolean;
  remarks?: string | null;
  approval_date?: string | null;
  creator?: { id?: number; name?: string; email?: string; phone?: string };
  approval_chain_level?: ApprovalChainLevel;
};

export type DocumentApprovalChain = {
  id?: number;
  process_type?: string;
  levels?: ApprovalChainLevel[];
};

export type ProjectClaimApproval = DocumentApproval;
export type CertificateApproval = DocumentApproval;

// POST /project-payment-claim-approvals and /project-subcontract-certificate-approvals take
// claim_id or certificate_id; PUT takes { status, remarks, approval_date }.
export type ApprovalPayload = {
  claim_id?: number;
  certificate_id?: number;
  chain_level_id?: number;
  status: ApprovalDecision;
  remarks?: string | null;
  approval_date?: string;
} & Record<string, unknown>;

export type ApprovalUpdatePayload = {
  status: ApprovalDecision;
  remarks?: string | null;
  approval_date?: string;
} & Record<string, unknown>;

export type DocumentStatus =
  'draft' | 'in_review' | 'rejected' | 'approved' | 'invoiced' | 'returned';

export type DocumentAdjustment = {
  id?: number;
  type?: string;
  type_name?: string;
  description?: string;
  amount?: number | string;
  percentage?: number | string | null;
  complement_ledger_id?: number;
  complement_ledger?: { id: number; name: string } | null;
};

// What the claim and certificate forms send for each adjustment.
export type AdjustmentPayload = {
  description?: string;
  complement_ledger_id?: number;
  type: 'addition' | 'deduction';
  amount?: number;
  percentage?: number | null;
};

// ---------- Project payment claims ----------

export type ClaimItem = {
  id?: number;
  project_deliverable_id: number;
  // description and measurement_unit: read by the claim document (details response).
  project_deliverable?: {
    id: number;
    contract_rate?: number;
    rate?: number;
    description?: string;
    measurement_unit?: MeasurementUnitRef | null;
  } | null;
  deliverable?: { id: number; contract_rate?: number; rate?: number } | null;
  remarks?: string | null;
  certified_quantity: number | string;
  revenue_ledger_id?: number;
  revenue_ledger?: { id: number; name?: string } | null;
  // Read by the claim document (GET /project-payment-claims/{id}/details).
  measurement_unit?: MeasurementUnitRef | null;
  previous_certified_quantity?: number;
};

export type Claim = {
  id: number;
  claimNo?: string;
  claim_date?: string;
  remarks?: string;
  amount?: number;
  vat_percentage?: number | null;
  vat_amount?: number | null;
  total_amount?: number | null;
  currency_id?: number;
  currency?: CurrencyRef | null;
  status?: DocumentStatus;
  // Backend-computed, e.g. "Waiting for {Role}".
  status_label?: string;
  invoice_date?: string | null;
  // The generated Customer Invoice. due_date, customer_reference and terms_and_instructions only
  // come with GET /project-payment-claims/{id}/details.
  customer_invoice?: {
    id: number;
    invoiceNo: string;
    due_date?: string | null;
    customer_reference?: string | null;
    terms_and_instructions?: string | null;
  } | null;
  approval_chain_id?: number | null;
  approval_chain?: DocumentApprovalChain | null;
  approvals?: ProjectClaimApproval[];
  created_by?: number | string;
  creator?: { id?: number; name?: string } | null;
  // Only on the org-wide list (GET /project-payment-claims).
  project_id?: number | string;
  project?: { id?: number | string; name?: string } | null;
  client?: { id?: number | string; name?: string } | null;
  // GET /project-payment-claims/{id}/details.
  claim_items?: ClaimItem[];
  adjustments?: DocumentAdjustment[];
};

export type ClaimPayload = {
  id?: number;
  // Web sends claim.project_id || project.id: a string from some responses, and none when a claim
  // is edited from the org-wide list and its details lack it.
  project_id?: number | string;
  remarks: string;
  claim_date: string;
  currency_id: number;
  // null when an edited claim had none (web sends claim.vat_percentage as it came).
  vat_percentage?: number | null;
  due_date?: string;
  customer_reference?: string;
  terms_and_instructions?: string;
  claimed_deliverables: {
    project_deliverable_id: number;
    certified_quantity: number;
    revenue_ledger_id?: number;
    remarks: string | null;
  }[];
  adjustments: AdjustmentPayload[];
} & Record<string, unknown>;

// POST /project-payment-claims/{id}/invoice (empty body allowed).
export type ClaimInvoicePayload = {
  due_date?: string;
  customer_reference?: string;
  terms_and_instructions?: string;
};

// ---------- Subcontract certificates ----------

export type CertifiedTaskItem = {
  id?: number;
  // name and quantity: read by the certificate document (details response).
  task?: { id?: number; rate?: number; name?: string; quantity?: number } | null;
  project_subcontract_task_id?: number;
  remarks?: string | null;
  certified_quantity?: number | string;
  rate?: number;
  // Read by the certificate document (GET /project-subcontract-certificates/{id}).
  measurement_unit?: MeasurementUnitRef | null;
  previous_certified_quantity?: number;
};

export type Certificate = {
  id: number;
  certificateNo?: string;
  certificate_date?: string | null;
  remarks?: string | null;
  amount?: number | null;
  vat_percentage?: number | null;
  vat_amount?: number | null;
  total_amount?: number | null;
  currency?: CurrencyRef | null;
  status?: DocumentStatus;
  status_label?: string;
  // The generated Supplier Bill. due_date and supplier_reference only come with
  // GET /project-subcontract-certificates/{id}.
  supplier_invoice?: {
    id: number;
    invoiceNo: string;
    due_date?: string | null;
    supplier_reference?: string | null;
  } | null;
  // True once an approved payment request links to it; the backend then blocks edit / delete.
  has_approved_payment_request?: boolean;
  invoice_date?: string | null;
  approval_chain_id?: number | null;
  approval_chain?: DocumentApprovalChain | null;
  approvals?: CertificateApproval[];
  created_by?: number | string;
  creator?: { id?: number; name?: string } | null;
  // Only on the org-wide list (GET /project-subcontract-certificates).
  project_subcontract_id?: number | string;
  project?: { id?: number | string; name?: string } | null;
  subcontractor?: { id?: number | string; name?: string } | null;
  // GET /project-subcontract-certificates/{id}.
  items?: CertifiedTaskItem[];
  adjustments?: DocumentAdjustment[];
};

export type CertificatePayload = {
  id?: number;
  project_subcontract_id: number;
  remarks: string;
  certificate_date: string;
  vat_percentage?: number;
  due_date?: string;
  supplier_reference?: string;
  certified_tasks: {
    project_subcontract_task_id?: number;
    remarks?: string | null;
    certified_quantity: number;
  }[];
  adjustments: AdjustmentPayload[];
} & Record<string, unknown>;

// POST /project-subcontract-certificates/{id}/invoice (empty body allowed).
export type CertificateInvoicePayload = {
  due_date?: string;
  supplier_reference?: string;
};

// ---------- Lists ----------

// What the paginated PM lists answer (Laravel paginator).
export type PmPage<T> = {
  data: T[];
  total?: number;
  current_page?: number;
  last_page?: number;
  per_page?: number;
  next_page_url?: string | null;
};

// Web JumboRqList queryParams of the project-scoped lists (BFFs forward them all).
export type ProjectListParams = {
  keyword?: string;
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
} & Record<string, unknown>;

// Web ProjectDocumentFilters → documentFiltersToQueryParams, plus keyword / page / limit.
export type DocumentListParams = {
  keyword?: string;
  page?: number;
  limit?: number;
  status?: string;
  cost_center_ids?: string;
  next_approval_role_id?: number;
  from?: string;
  to?: string;
} & Record<string, unknown>;

// ---------- Reports ----------

// One row of GET /project-status-report?as_at.
export type ProjectStatusReportRow = {
  id: number;
  projectNo?: string;
  name?: string;
  client?: string | null;
  category?: string | null;
  contract_value?: number;
  site_implementation_percentage?: number;
  time_elapsed_percentage?: number;
  progressive_revenue?: number;
  progressive_revenue_percentage?: number;
  billed_revenue?: number;
  billed_revenue_percentage?: number;
  unbilled_revenue?: number;
  unbilled_revenue_percentage?: number;
  received_payments?: number;
  received_payments_percentage?: number;
  certified_pending_payment?: number;
  certified_pending_payment_percentage?: number;
  outstanding_liabilities?: number;
  remarks?: string | null;
};

export type ProjectStatusReport = {
  data: ProjectStatusReportRow[];
  totals?: {
    contract_value?: number;
    progressive_revenue?: number;
    billed_revenue?: number;
    unbilled_revenue?: number;
    received_payments?: number;
    certified_pending_payment?: number;
    outstanding_liabilities?: number;
  };
};
