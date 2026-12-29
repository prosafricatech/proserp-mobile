import type en from '../../en/assets/reports';

// Swahili for dictionary.assets.reports; typed against the English file.
const reports: typeof en = {
  // ---- Copied from web dictionary.reports
  // (src/dictionaries/sw/assets/assets.json). ----
  schedule: {
    title: 'Ratiba ya Mali za Kudumu',
    labels: {
      from: 'Kutoka',
      to: 'Hadi',
      category: 'Kategoria',
      assetsCount: 'Mali',
      costBf: 'Gharama Iliyobeba',
      additions: 'Nyongeza',
      disposalsCost: 'Uuzaji/Uondoaji',
      costCf: 'Gharama Inayobebwa',
      depBf: 'Uchakavu Uliobeba',
      depCharge: 'Tozo',
      depReleased: 'Iliyoachiliwa kwa Uuzaji',
      depCf: 'Uchakavu Unaobebwa',
      nbvCf: 'Thamani Halisi ya Kitabu',
      total: 'JUMLA',
      showDetails: 'Onyesha maelezo ya kila mali',
    },
    buttons: {
      run: 'Endesha Ripoti',
      downloadExcel: 'Pakua Excel',
    },
    downloading: 'Inapakua...',
  },

  // ---- Mobile: what a failed run or Excel shows when the server gives no message (web shows
  // the response's status text; its BFF answers a failed Excel with the excelFailed text). ----
  mobile: {
    loadFailed: 'Imeshindwa kupakia ripoti',
    excelFailed: 'Imeshindwa kutengeneza ratiba ya mali za kudumu',
  },
};

export default reports;
