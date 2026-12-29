import type en from '../../en/projectManagement/wbs';

// Swahili for dictionary.projectManagement.wbs; typed against the English file. Copied from web
// src/dictionaries/sw/projectManagement/wbsBudgetsClaims.json and forms/projectsAndMisc.json.
const wbs: typeof en = {
  common: {
    noDatesSet: 'Hakuna tarehe za kuanza/kumaliza — maendeleo ya utekelezaji pekee.',
    onTrack: 'Utekelezaji uko sawa na muda uliopita.',
    lagging: 'Utekelezaji uko nyuma ya muda uliopita. Fuatilia kwa karibu.',
    behindSchedule: 'Utekelezaji uko nyuma sana ya ratiba.',
    progressStatus: 'Hali ya maendeleo.',
    execution: 'Utekelezaji',
    timeElapsed: 'Muda Uliopita',
    timeNotSet: 'Muda: Haujawekwa',
    notSet: 'Haijawekwa',
    duration: 'Muda',
    remaining: 'Zilizobaki',
    days: 'siku',
    weight: 'Uzito',
    progress: 'Maendeleo',
    quantity: 'Kiasi',
    executed: 'Kilichotekelezwa',
    close: 'Funga',
    edit: 'Hariri',
    delete: 'Futa',
    view: 'Angalia',
    confirmDelete: 'Thibitisha Kufuta',
    tasks: 'Kazi',
  },
  activity: {
    confirmDeleteText: 'Una uhakika unataka kufuta Shughuli hii ya Ratiba?',
    notFound: 'Hakuna Shughuli ya Ratiba Iliyopatikana',
    loadMore: 'Pakia shughuli zaidi',
  },
  task: {
    confirmDeleteText: 'Una uhakika unataka kufuta Kazi hii?',
    addTaskFor: 'Ongeza Kazi ya {name}',
  },
  taskView: {
    taskTitle: 'Kazi ya {name}',
    taskDetails: 'Maelezo ya kazi',
    detailsAndUsage: 'Maelezo ya kazi na matumizi ya rasilimali',
    percentOf: '% ya ',
    deliverables: 'Vinavyotolewa',
    materialUsed: 'Malighafi Iliyotumika',
    deliverablesTable: 'Jedwali la Vinavyotolewa',
    code: 'Msimbo',
    description: 'Maelezo',
    contributionPercentage: 'Asilimia ya Mchango',
    noDeliverables: 'Hakuna vinavyotolewa vya kazi hii',
    date: 'Tarehe',
    productName: 'Jina la Bidhaa',
    quantity: 'Kiasi',
    budgetedQuantity: 'Kiasi Kilichopangwa kwenye Bajeti',
    budgetBalance: 'Salio la Bajeti',
    aggregated: 'Iliyojumuishwa',
  },

  forms: {
    wbs: {
      errors: {
        nameRequired: 'Jina la shughuli linahitajika',
        weightRequired: 'Asilimia ya uzito inahitajika',
      },
      titles: {
        edit: 'Hariri: {name}',
        newSub: 'Shughuli Mpya ya {name}',
        new: 'Shughuli Mpya ya Ratiba',
      },
    },
    tasks: {
      errors: {
        nameRequired: 'Jina la kazi linahitajika',
        nameMax: 'Jina la kazi lisizidi herufi 191',
        weightRequired: 'Asilimia ya Uzito inahitajika',
        weightMin: 'Asilimia ya Uzito lazima iwe kubwa kuliko au sawa na 0',
        totalExceedsActivity:
          'Jumla ya asilimia haipaswi kuzidi 100%. Kwa sasa umetenga {total}% kwa Shughuli hii.',
        contributionMin: 'Asilimia ya Mchango lazima iwe kubwa kuliko au sawa na 0',
        contributionMax: 'Asilimia ya Mchango lazima iwe chini ya au sawa na 100',
        contributionRequired: 'Asilimia ya Mchango inahitajika wakati Kinachotolewa kimechaguliwa',
        contributionType: 'Asilimia ya Mchango inahitajika',
        duplicateDeliverable: 'Kinachotolewa kimerudiwa. Chagua Kinachotolewa tofauti.',
        contributionExceeds:
          'Jumla ya mchango wa kinachotolewa inazidi 100% pamoja na kazi mpya. Jumla ni {total}%.',
      },
      titles: {
        edit: 'Hariri Kazi ya {name}',
        new: 'Kazi Mpya ya {name}',
        deliverableContributions: 'Michango ya Vinavyotolewa',
      },
      labels: {
        taskName: 'Jina la Kazi',
        milestone: 'Hatua Muhimu',
        dependencies: 'Utegemezi',
        handlers: 'Wasimamizi',
        weightPercentage: 'Asilimia ya Uzito',
        deliverable: 'Kinachotolewa',
        contributionPercentage: 'Asilimia ya Mchango',
      },
      buttons: {
        addContribution: 'Ongeza Mchango',
      },
    },
  },

  mobile: {
    expand: 'Panua {name}',
    collapse: 'Kunja {name}',
    clear: 'Ondoa chaguo',
    somethingWentWrong: 'Hitilafu imetokea',
  },
};

export default wbs;
