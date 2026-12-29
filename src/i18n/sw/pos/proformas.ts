import type en from '../../en/pos/proformas';

// Swahili for src/i18n/en/pos/proformas.ts. Keys must match the English file.
const proformas: typeof en = {
  list: {
    title: 'Ankara za Proforma',
    selectOutlet: 'Tafadhali chagua kituo cha mauzo',
    from: 'Kuanzia',
    to: 'Hadi',
  },
  status: {
    valid: 'halali',
    expired: 'imeisha muda',
    notApplicable: 'Haitumiki',
  },
  actions: {
    sale: 'Uza',
  },
  deleteDialog: {
    title: 'Thibitisha Proforma',
    message: 'Una uhakika unataka kufuta Proforma hii?',
  },
  form: {
    currency: 'Sarafu',
    unit: 'Kipimo',
  },
  saleForm: {
    clearClient: 'Ondoa mteja',
  },
  document: {
    title: 'ANKARA YA PROFORMA',
    proformaDate: 'Tarehe ya Proforma',
    reference: 'Rejea',
    validUntil: 'Halali Hadi',
    serialNo: 'Na.',
    productService: 'Bidhaa/Huduma',
    unit: 'Kipimo',
    quantity: 'Kiasi',
    price: 'Bei',
    priceExclusive: 'Bei (Bila VAT)',
    vat: 'VAT',
    amount: 'Kiasi cha Fedha',
    amountInclusive: 'Kiasi cha Fedha (Pamoja na VAT)',
    subtotal: 'Jumla Ndogo',
    vatRate: 'VAT ({rate}%)',
    grandTotal: 'Jumla Kuu',
    total: 'Jumla',
    remarks: 'Maoni',
  },
  messages: {
    saved: 'Proforma imehifadhiwa',
    deleted: 'Proforma imefutwa',
    saleCreated: 'Mauzo yamehifadhiwa',
  },
};

export default proformas;
