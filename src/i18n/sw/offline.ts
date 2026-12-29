import type en from '../en/offline';

// Swahili for dictionary.offline; typed against the English file.
const offline: typeof en = {
  status: {
    offline: 'Huna mtandao',
    syncing: 'Inatuma rekodi zilizohifadhiwa',
    waiting: 'Rekodi {count} zinasubiri kutumwa',
    needsAttention: 'Rekodi {count} zinahitaji uangalizi wako',
    offlineSession: 'Huna mtandao. App inatumia kipindi chako cha mwisho kilichohifadhiwa.',
  },
  pendingSync: {
    title: 'Rekodi zinazosubiri',
    online: 'Una mtandao. Rekodi zilizohifadhiwa zinatumwa zenyewe.',
    offline: 'Huna mtandao. Rekodi zilizohifadhiwa zitatumwa mtandao ukirudi.',
    syncNow: 'Tuma sasa',
    empty: 'Hakuna kinachosubiri kutumwa.',
    recordedAt: 'Imerekodiwa {time}',
    attempts: 'Majaribio: {count}',
    otherAccounts:
      'Rekodi {count} za akaunti au organization nyingine zimehifadhiwa kwenye simu hii. Zitatumwa akaunti hiyo itakapoingia.',
    statuses: {
      pending: 'Inasubiri',
      sending: 'Inatumwa',
      rejected: 'Imekataliwa na server',
      unknown: 'Haijathibitishwa',
    },
    unknownChecked:
      'Mtandao ulikatika wakati wa kutuma. App itaangalia server kwanza kabla ya kuituma tena.',
    unknownManual:
      'Mtandao ulikatika wakati wa kutuma, kwa hiyo huenda server tayari ina rekodi hii. Angalia orodha ya rekodi kabla ya kuituma tena.',
    actions: {
      retry: 'Tuma tena',
      fix: 'Rekebisha',
      discard: 'Futa',
    },
    discardTitle: 'Futa rekodi hii?',
    discardBody: 'Rekodi hii haijafika kwenye server. Ukiifuta, itapotea.',
  },
  queued: 'Imehifadhiwa kwenye simu. Itatumwa mtandao ukirudi.',
  queuedNoAnswer:
    'Server haikujibu, kwa hiyo rekodi imehifadhiwa kwenye simu hii. Itakaguliwa na kutumwa yenyewe.',
  sent: 'Rekodi {count} zilizohifadhiwa zimetumwa.',
  savedData: 'Huna mtandao: unaona data iliyohifadhiwa {time}.',
  notAvailableOffline:
    'Haipatikani bila mtandao bado. Fungua skrini hii mara moja ukiwa na mtandao.',
  signOutPending:
    'Rekodi {count} bado hazijatumwa. Zitabaki kwenye simu hii na kutumwa utakapoingia tena kwa akaunti hii.',
  draft: {
    title: 'Uendelee na rasimu yako?',
    body: 'Rasimu ya fomu hii ilihifadhiwa kwenye simu hii {time}. Uendelee nayo, au uifute?',
    restore: 'Endelea na rasimu',
    discard: 'Futa rasimu',
    savedOnDevice: 'Imehifadhiwa kwenye simu hii {time}',
  },
  boot: {
    title: 'Imeshindwa kufikia ProsERP',
    retry: 'Jaribu tena',
    signOut: 'Toka',
  },
};

export default offline;
