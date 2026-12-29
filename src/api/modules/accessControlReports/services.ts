// Port of live-repo organizations/accessControlReports/access-control-reports-services.js (web BFF
// routes under /api/accessControlReports): the three access control reports, and the calls that
// record a PDF export in the audit trail. Web draws the PDFs itself (@react-pdf; mobile writes
// them as HTML), so those calls send an empty body and only log the export.

import { api } from '../../client';
import type { ReportApprovalChain, ReportRole, ReportUser } from './types';

// Web keeps `data || []`; mobile also turns any other answer into an empty list.
const rows = <T>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : []);

export const accessControlReportsApi = {
  // Web: rolesPermissions → /api/accessControlReports/rolesPermissions →
  // GET /access-control/reports/roles-permissions.
  async rolesPermissions() {
    const { data } = await api.get<ReportRole[]>('/access-control/reports/roles-permissions');
    return rows<ReportRole>(data);
  },

  // Web: markRolesPermissionsPdfExported → /api/accessControlReports/rolesPermissions/pdf-exported
  // → POST /access-control/reports/roles-permissions/pdf-exported.
  async markRolesPermissionsPdfExported() {
    await api.post('/access-control/reports/roles-permissions/pdf-exported', {});
  },

  // Web: usersRoles → /api/accessControlReports/usersRoles → GET /access-control/reports/users-roles.
  async usersRoles() {
    const { data } = await api.get<ReportUser[]>('/access-control/reports/users-roles');
    return rows<ReportUser>(data);
  },

  // Web: markUsersRolesPdfExported → /api/accessControlReports/usersRoles/pdf-exported →
  // POST /access-control/reports/users-roles/pdf-exported.
  async markUsersRolesPdfExported() {
    await api.post('/access-control/reports/users-roles/pdf-exported', {});
  },

  // Web: approvalChains → /api/accessControlReports/approvalChains →
  // GET /access-control/reports/approval-chains.
  async approvalChains() {
    const { data } = await api.get<ReportApprovalChain[]>(
      '/access-control/reports/approval-chains'
    );
    return rows<ReportApprovalChain>(data);
  },

  // Web: markApprovalChainsPdfExported → /api/accessControlReports/approvalChains/pdf-exported →
  // POST /access-control/reports/approval-chains/pdf-exported.
  async markApprovalChainsPdfExported() {
    await api.post('/access-control/reports/approval-chains/pdf-exported', {});
  },
};
