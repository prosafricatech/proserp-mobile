// Offline work (Hatua 12): connectivity, the outbox of records waiting to be sent, saved
// reference data and the offline app start. Read as dictionary.offline. Mobile-only strings
// (web has no offline mode). Keep keys aligned with src/i18n/sw/offline.ts.
const offline = {
  status: {
    offline: "You're offline",
    syncing: 'Sending saved records',
    waiting: '{count} records waiting to be sent',
    needsAttention: '{count} records need your attention',
    offlineSession: "You're offline. The app is using your last saved session.",
  },
  pendingSync: {
    title: 'Pending sync',
    online: 'Online. Saved records are sent automatically.',
    offline: "You're offline. Saved records are sent when the connection returns.",
    syncNow: 'Sync now',
    empty: 'Nothing is waiting to be sent.',
    recordedAt: 'Recorded {time}',
    attempts: 'Attempts: {count}',
    otherAccounts:
      '{count} records from another account or organization are kept on this device. They are sent when that account signs in.',
    statuses: {
      pending: 'Waiting',
      sending: 'Sending',
      rejected: 'Rejected by the server',
      unknown: 'Not confirmed',
    },
    unknownChecked:
      'The connection dropped while sending. The app checks the server before sending it again.',
    unknownManual:
      'The connection dropped while sending, so the server may already have this record. Check the records list before sending it again.',
    actions: {
      retry: 'Send again',
      fix: 'Fix',
      discard: 'Discard',
    },
    discardTitle: 'Discard this record?',
    discardBody: 'This record has not reached the server. If you discard it, it is lost.',
  },
  queued: "Saved on this device. It will be sent when you're back online.",
  queuedNoAnswer:
    'The server did not answer, so the record is saved on this device. It is checked and sent automatically.',
  sent: '{count} saved records were sent.',
  savedData: 'Offline: showing data saved {time}.',
  notAvailableOffline: 'Not available offline yet. Open this screen once while online.',
  signOutPending:
    '{count} records have not been sent yet. They stay on this device and are sent when you sign in again with this account.',
  draft: {
    title: 'Continue from your draft?',
    body: 'A draft of this form was saved on this device on {time}. Continue from it, or discard it?',
    restore: 'Continue from draft',
    discard: 'Discard draft',
    savedOnDevice: 'Saved on this device {time}',
  },
  boot: {
    title: 'Could not reach ProsERP',
    retry: 'Try again',
    signOut: 'Sign out',
  },
};

export default offline;
