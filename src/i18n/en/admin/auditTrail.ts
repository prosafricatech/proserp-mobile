// Admin and tools strings: Masters > Audit Trail (organization activity and auth trail).
// Read as dictionary.admin.auditTrail. Owner: A3 (audit trail).
// Web has no dictionary for this page: these keys hold its hardcoded English (AuditTrailPage,
// AuditActionGroupList, AuditEntryViewer). Its two row tooltips come from dictionary.tooltips
// (viewEntry, viewResourceHistory), and the dialog's Close from dictionary.tooltips.close.
// Keep keys aligned with src/i18n/sw/admin/auditTrail.ts.
const auditTrail = {
  title: 'Audit Trail',
  tabs: {
    organization: 'Organization Activity',
    auth: 'Auth Trail',
  },
  filters: {
    keyword: 'Keyword',
    from: 'From',
    to: 'To',
    action: 'Action',
    resource: 'Resource',
    // ---- Mobile: the clear (×) button of a date filter. ----
    clearDate: 'Clear date',
  },
  list: {
    empty: 'No audit records found.',
    // An entry with no user (web actorName()).
    system: 'System',
    unknownEvent: 'Unknown Event',
    // The group's entry count (shown from 2 entries).
    entries: '{count} entries',
    // After the first two changes of an entry's summary: how many more it has (web
    // summarizeEntry()).
    moreChanges: '+{count} more',
  },
  entry: {
    title: 'Audit Entry',
    failed: '⚠️ This action was attempted but failed. Changes may not have been saved.',
    request: 'Request: {id}',
    notAvailable: 'N/A',
    record: 'Record',
    type: 'Type',
    name: 'Name',
    user: 'User',
    ip: 'IP',
    timestamp: 'Timestamp',
    changes: 'Changes ({count})',
    relation: 'Relation',
    context: 'Context',
  },
  history: {
    title: 'Resource History: {resource} #{id}',
    empty: 'No history found for this resource.',
  },
};

export default auditTrail;
