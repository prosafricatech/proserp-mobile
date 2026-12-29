import type en from '../../en/pos/invoices';

// Swahili for src/i18n/en/pos/invoices.ts. Keys must match the English file.
const invoices: typeof en = {
  common: {
    yes: 'Ndiyo',
    close: 'Funga',
    pdf: 'PDF',
    somethingWentWrong: 'Kuna hitilafu imetokea',
    none: 'Hakuna',
    noOptions: 'Hakuna chaguo',
  },
  invoices: {
    create: 'Toa ankara ya {saleNo}',
    view: 'Tazama ankara {invoiceNo}',
    adjustment: 'Marekebisho ya {invoiceNo}',
    edit: 'Hariri {invoiceNo}',
    delete: 'Futa {invoiceNo}',
    empty: 'Hakuna ankara zilizopatikana',
    documentTitle: 'Ankara {invoiceNo}',
    deleteTitle: 'Thibitisha Kufuta',
    deleteMessage: 'Una uhakika unataka kufuta ankara hii?',
    noItems: 'Hakuna bidhaa za kuwekea ankara. Tafadhali chagua hati za uwasilishaji.',
  },
  adjustments: {
    view: 'Tazama marekebisho {voucherNo}',
    edit: 'Hariri {adjustmentNo}',
    delete: 'Futa {adjustmentNo}',
    empty: 'Hakuna marekebisho ya mauzo yaliyopatikana',
    documentTitle: 'Marekebisho {voucherNo}',
    deleteTitle: 'Thibitisha Kufuta',
    deleteMessage: 'Una uhakika unataka kufuta marekebisho haya?',
    deleteFailed: 'Imeshindikana kufuta marekebisho',
    confirmDeleteTitle: 'Thibitisha kufuta?',
    confirmDeleteMessage: 'Ukisema ndiyo, marekebisho haya yatafutwa',
    selectLine: 'Chagua mstari wa {index}',
  },
  adjustmentDocument: {
    debitNote: 'HATI YA DEBITI',
    creditNote: 'HATI YA KREDITI',
    costCenter: 'Kituo cha Gharama',
    costCenters: 'Vituo vya Gharama',
    product: 'Bidhaa',
    unit: 'Kipimo',
    quantity: 'Kiasi',
    rate: 'Kiwango',
    vat: 'VAT',
    amount: 'Kiasi cha Fedha',
    exempt: 'Imesamehewa',
    noItems: 'Hakuna bidhaa zilizopatikana',
    subtotal: 'Jumla Ndogo',
    total: 'Jumla',
    grandTotal: 'Jumla Kuu',
    narration: 'Maelezo ya Muamala',
    postedBy: 'Imewekwa na',
  },
};

export default invoices;
