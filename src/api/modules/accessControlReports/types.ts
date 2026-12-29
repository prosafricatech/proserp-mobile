// The rows of live-repo's access control reports, as the report components and their PDF
// documents type them (organizations/accessControlReports/{RolesPermissions,UsersRoles,
// ApprovalChains}Report.tsx). Each report answers a plain array.

type Named = { id: number; name: string };

/** A permission: the modules it is gated behind, or core (always available). */
export type ReportPermission = {
  id: number;
  name: string;
  is_core?: boolean;
  modules?: Named[];
};

/** Roles & Permissions: a role and its permissions. */
export type ReportRole = {
  id: number;
  name: string;
  description?: string;
  permissions: ReportPermission[];
};

/** Users vs Roles: a member of the organization and their roles in it. */
export type ReportUser = {
  id: number;
  name: string;
  email: string;
  phone?: string;
  organization_roles: Named[];
};

export type ReportApprovalChainLevel = {
  id: number;
  position_index: number;
  label?: string;
  role?: Named;
};

/** Approval Chains: a chain, its scope (cost center or department) and its levels. */
export type ReportApprovalChain = {
  id: number;
  process_type: string;
  status: string;
  cost_center?: { name: string };
  department?: { name: string };
  levels: ReportApprovalChainLevel[];
};
