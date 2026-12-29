import type en from '../../en/assets/glMappings';

// Swahili for dictionary.assets.glMappings; typed against the English file.
const glMappings: typeof en = {
  // ---- Copied from web dictionary.glMappings
  // (src/dictionaries/sw/assets/assets.json). ----
  list: {
    labels: {
      listHeader: 'Uunganishaji wa Mali na Daftari',
      category: 'Kategoria',
      assetLedger: 'Daftari la Mali',
      accumulatedDepreciationLedger: 'Daftari la Uchakavu Uliokusanywa',
      depreciationExpenseLedger: 'Daftari la Gharama ya Uchakavu',
      disposalGainLossLedger: 'Daftari la Faida/Hasara ya Uuzaji',
      actions: 'Vitendo',
      newCreateLabel: 'Uunganishaji Mpya',
    },
    actionsTitle: {
      labels: {
        edit: 'Hariri',
        delete: 'Futa',
      },
    },
    dialog: {
      showDialog: {
        title: 'Thibitisha Kufuta?',
        content:
          'Ukisema ndiyo, uunganishaji huu utafutwa iwapo hakuna mali zilizosajiliwa chini ya kategoria hii',
      },
    },
  },
  form: {
    title: 'Uunganishaji Mpya wa Mali na Daftari',
    editTitle: 'Hariri Uunganishaji wa Mali na Daftari',
    sections: {
      defaults: 'Chaguo-msingi kwa mali mpya katika kategoria hii (si lazima)',
    },
    labels: {
      category: 'Kategoria ya Bidhaa',
      assetLedger: 'Daftari la Mali',
      accumulatedDepreciationLedger: 'Daftari la Uchakavu Uliokusanywa',
      depreciationExpenseLedger: 'Daftari la Gharama ya Uchakavu',
      disposalGainLossLedger: 'Daftari la Faida/Hasara ya Uuzaji',
      defaultUsefulLifeMonths: 'Muda wa Matumizi wa Kawaida (Miezi)',
      defaultDepreciationMethod: 'Mbinu ya Kawaida ya Uchakavu',
      defaultDepreciationRate: 'Kiwango cha Kawaida cha Uchakavu (% kwa mwaka)',
    },
    help: {
      defaultUsefulLifeMonths: 'Hutumika kujaza mapema usajili wa Mstari Ulionyooka',
      defaultDepreciationRate: 'Hutumika kujaza mapema usajili wa Salio Linalopungua',
    },
    buttons: {
      save: 'Hifadhi',
      cancel: 'Ghairi',
    },
    messages: {
      createSuccess: 'Uunganishaji wa mali na daftari umeongezwa kikamilifu',
      updateSuccess: 'Uunganishaji wa mali na daftari umesasishwa kikamilifu',
      deleteSuccess: 'Uunganishaji wa mali na daftari umefutwa kikamilifu',
    },
    errors: {
      validation: {
        productCategoryId: {
          required: 'Kategoria inahitajika',
        },
        assetLedgerId: {
          required: 'Daftari la mali linahitajika',
        },
        accumulatedDepreciationLedgerId: {
          required: 'Daftari la uchakavu uliokusanywa linahitajika',
        },
        depreciationExpenseLedgerId: {
          required: 'Daftari la gharama ya uchakavu linahitajika',
        },
        disposalGainLossLedgerId: {
          required: 'Daftari la faida/hasara ya uuzaji linahitajika',
        },
      },
    },
  },

  // ---- Mobile: the "—" option of the default method (no default; hardcoded in web's form),
  // the message for text that is not a number (web's number inputs cannot hold any), and the
  // delete failure web shows only as the server's text. ----
  mobile: {
    noDefaultMethod: '—',
    enterNumber: 'Weka namba',
    deleteFailed: 'Imeshindwa kufuta uunganishaji wa mali na daftari',
  },
};

export default glMappings;
