import { budgetKeys, projectTimelineActivitiesKey } from './projects/profile/budgets/budgetQueries';

// Query keys for Project Management, all under ['projectManagement', organizationId, ...]
// except the project budgets, which share Accounts > Budgets' prefix so a budget change in
// either place refreshes both. Lists rendered by ProsRqList pass these as `queryKey`;
// ProsRqList appends { keyword, filters } itself.
//
// Which key each screen uses (web key in brackets):
// - Projects list: projects.list ['projects']. Project form and delete invalidate
//   projects.all (list, detail, figures).
// - Project profile shell (ProjectProfileProvider): projects.detail ['showProject', { id }],
//   deliverableGroups ['projectDeliverableGroups', id], timelineActivities
//   ['projectTimelineActivities', id] and projectBudgets ['projectBudgets', id, costCenterId].
// - Dashboard tab: projects.dashboardFigures ['projectDashboardFigures', id],
//   projects.commitments ['projectCommitments', id], projects.liabilities (creditors / debtors)
//   and projects.inventoryValue (the inventory card and its trend).
// - Deliverables tab: deliverableGroups (invalidate after any group / deliverable change or
//   import), deliverables.detail ['deliverableDetails', id].
// - WBS tab: timelineActivities (invalidate after any activity / task change),
//   tasks.detail and tasks.materialUsed ['taskMaterialsUsed'].
// - Budgets tab: projectBudgets (budget mutations already invalidate budgetKeys.list).
// - Updates tab: updates.list ['projectUpdates'], updates.detail ['editProjectUpdate', { id }];
//   invalidate updates.all and timelineActivities (executed quantities change).
// - Subcontracts tab: subcontracts.list ['subcontracts'], subcontracts.detail
//   ['SubContractDetails', { id }], subcontracts.tasks (one key for web's ['subContractTasks']
//   and ['subContractTasksForMaterialIssued']), subcontracts.taskDetails,
//   subcontracts.materialIssued ['SubContractMaterialIssued'] and materialIssuedDetails,
//   subcontracts.options ['subcontractOptions', projectId] (the update form's picker).
// - Certificates (subcontract tab and the org-wide list): certificates.list(subcontractId) and
//   certificates.approvedList share web's ['Certificates']; invalidate certificates.all after
//   any certificate or approval change. certificates.detail replaces ['CertificateDetails'] and
//   ['certificateDetails'].
// - Claims (project tab and the org-wide list): claims.list(projectId) and claims.approvedList
//   share web's ['projectProjectClaims']; invalidate claims.all. claims.detail replaces
//   ['claimDetails', id] and ['claim-details', id].
// - Users tab: projects.users ['projectUsers'] and costCenterUsers ['cost-center-users', id];
//   attach / detach invalidate both.
// - Project categories: projectCategories.list (the page) and projectCategories.options (the
//   form's selector). Web shares ['projectCategories'] between them; mobile keeps the infinite
//   list and the plain options query apart and invalidates projectCategories.all.
// - Reports: reports.projectStatus ['projectStatusReport', asAt].

export { projectTimelineActivitiesKey };

type OrganizationId = number | string | undefined;
type Id = number | string | undefined;

const root = (organizationId: OrganizationId) => ['projectManagement', organizationId];
const projectsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'projects'];
const categoriesRoot = (organizationId: OrganizationId) => [
  ...root(organizationId),
  'projectCategories',
];
const updatesRoot = (organizationId: OrganizationId) => [...root(organizationId), 'updates'];
const subcontractsRoot = (organizationId: OrganizationId) => [
  ...root(organizationId),
  'subcontracts',
];
const certificatesRoot = (organizationId: OrganizationId) => [
  ...root(organizationId),
  'certificates',
];
const claimsRoot = (organizationId: OrganizationId) => [...root(organizationId), 'claims'];

export const projectKeys = {
  all: root,

  projects: {
    all: projectsRoot,
    list: (organizationId: OrganizationId) => [...projectsRoot(organizationId), 'list'],
    detail: (organizationId: OrganizationId, id: Id) => [
      ...projectsRoot(organizationId),
      'detail',
      id,
    ],
    dashboardFigures: (organizationId: OrganizationId, id: Id) => [
      ...projectsRoot(organizationId),
      'dashboardFigures',
      id,
    ],
    commitments: (organizationId: OrganizationId, id: Id) => [
      ...projectsRoot(organizationId),
      'commitments',
      id,
    ],
    // Dashboard tab: the project's creditors / debtors tree (web [id, 'creditors'] and
    // [id, 'debitors']).
    liabilities: (organizationId: OrganizationId, id: Id, kind: 'creditors' | 'debtors') => [
      ...projectsRoot(organizationId),
      'liabilities',
      id,
      kind,
    ],
    // Dashboard tab: the cost center's inventory value per interval. Web keys the card by
    // ['inventoryValueTrend', costCenterId] and the trend by ['inventoryValueTrend', range],
    // which collides between projects; both read this one key.
    inventoryValue: (organizationId: OrganizationId, costCenterId: Id, aggregateBy: string) => [
      ...projectsRoot(organizationId),
      'inventoryValue',
      costCenterId,
      aggregateBy,
    ],
    users: (organizationId: OrganizationId, projectId: Id) => [
      ...projectsRoot(organizationId),
      'users',
      projectId,
    ],
  },

  // The users already on a project's cost center (excluded from the attach picker).
  costCenterUsers: (organizationId: OrganizationId, costCenterId: Id) => [
    ...root(organizationId),
    'costCenterUsers',
    costCenterId,
  ],

  // Web StakeholderSelectProvider (type 'all'), the PM forms' stakeholder pickers: the shared
  // stakeholderKeys.options(org) (masters/stakeholders/stakeholderQueries).

  projectCategories: {
    all: categoriesRoot,
    list: (organizationId: OrganizationId) => [...categoriesRoot(organizationId), 'list'],
    options: (organizationId: OrganizationId) => [...categoriesRoot(organizationId), 'options'],
  },

  deliverableGroups: (organizationId: OrganizationId, projectId: Id) => [
    ...root(organizationId),
    'projectDeliverableGroups',
    projectId,
  ],

  deliverables: {
    detail: (organizationId: OrganizationId, id: Id) => [
      ...root(organizationId),
      'deliverables',
      'detail',
      id,
    ],
    uncertifiedQuantity: (organizationId: OrganizationId, id: Id, asAt: string | null) => [
      ...root(organizationId),
      'deliverables',
      'uncertifiedQuantity',
      id,
      asAt,
    ],
  },

  timelineActivities: projectTimelineActivitiesKey,

  tasks: {
    detail: (organizationId: OrganizationId, id: Id) => [
      ...root(organizationId),
      'tasks',
      'detail',
      id,
    ],
    materialUsed: (organizationId: OrganizationId, taskId: Id) => [
      ...root(organizationId),
      'tasks',
      'materialUsed',
      taskId,
    ],
  },

  // Web showProjectBudgets({ id, cost_center_id }); the shell keeps only the first page.
  projectBudgets: (organizationId: OrganizationId, projectId: Id, costCenterId: Id) => [
    ...budgetKeys.list(organizationId),
    'project',
    projectId,
    costCenterId,
  ],

  updates: {
    all: updatesRoot,
    list: (organizationId: OrganizationId, projectId: Id) => [
      ...updatesRoot(organizationId),
      'list',
      projectId,
    ],
    detail: (organizationId: OrganizationId, id: Id) => [
      ...updatesRoot(organizationId),
      'detail',
      id,
    ],
    // The update form's material lines: a product's balance in a store on the line's date
    // (web getStoreBalances, fetched without a cache key). Under updates.all, so a saved update
    // refreshes it.
    materialBalances: (organizationId: OrganizationId, params: unknown) => [
      ...updatesRoot(organizationId),
      'materialBalances',
      params,
    ],
  },

  subcontracts: {
    all: subcontractsRoot,
    list: (organizationId: OrganizationId, projectId: Id) => [
      ...subcontractsRoot(organizationId),
      'list',
      projectId,
    ],
    detail: (organizationId: OrganizationId, id: Id) => [
      ...subcontractsRoot(organizationId),
      'detail',
      id,
    ],
    options: (organizationId: OrganizationId, projectId: Id) => [
      ...subcontractsRoot(organizationId),
      'options',
      projectId,
    ],
    tasks: (organizationId: OrganizationId, subcontractId: Id) => [
      ...subcontractsRoot(organizationId),
      'tasks',
      subcontractId,
    ],
    taskDetails: (organizationId: OrganizationId, id: Id, asAt: string | null) => [
      ...subcontractsRoot(organizationId),
      'taskDetails',
      id,
      asAt,
    ],
    materialIssued: (organizationId: OrganizationId, subcontractId: Id) => [
      ...subcontractsRoot(organizationId),
      'materialIssued',
      subcontractId,
    ],
    materialIssuedDetails: (organizationId: OrganizationId, id: Id) => [
      ...subcontractsRoot(organizationId),
      'materialIssuedDetails',
      id,
    ],
  },

  certificates: {
    all: certificatesRoot,
    list: (organizationId: OrganizationId, subcontractId: Id) => [
      ...certificatesRoot(organizationId),
      'list',
      subcontractId,
    ],
    approvedList: (organizationId: OrganizationId) => [
      ...certificatesRoot(organizationId),
      'approvedList',
    ],
    detail: (organizationId: OrganizationId, id: Id) => [
      ...certificatesRoot(organizationId),
      'detail',
      id,
    ],
  },

  claims: {
    all: claimsRoot,
    list: (organizationId: OrganizationId, projectId: Id) => [
      ...claimsRoot(organizationId),
      'list',
      projectId,
    ],
    approvedList: (organizationId: OrganizationId) => [
      ...claimsRoot(organizationId),
      'approvedList',
    ],
    detail: (organizationId: OrganizationId, id: Id) => [
      ...claimsRoot(organizationId),
      'detail',
      id,
    ],
  },

  reports: {
    projectStatus: (organizationId: OrganizationId, asAt: string | null) => [
      ...root(organizationId),
      'reports',
      'projectStatus',
      asAt,
    ],
  },
};
