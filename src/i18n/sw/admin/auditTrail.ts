import type en from '../../en/admin/auditTrail';

// Swahili for dictionary.admin.auditTrail; typed against the English file.
const auditTrail: typeof en = {
  title: 'Kumbukumbu za Ukaguzi',
  tabs: {
    organization: 'Shughuli za Shirika',
    auth: 'Kumbukumbu za Kuingia',
  },
  filters: {
    keyword: 'Neno la kutafuta',
    from: 'Kuanzia',
    to: 'Hadi',
    action: 'Kitendo',
    resource: 'Rasilimali',
    clearDate: 'Futa tarehe',
  },
  list: {
    empty: 'Hakuna kumbukumbu za ukaguzi zilizopatikana.',
    system: 'Mfumo',
    unknownEvent: 'Tukio Lisilojulikana',
    entries: 'Rekodi {count}',
    moreChanges: '+{count} zaidi',
  },
  entry: {
    title: 'Rekodi ya Ukaguzi',
    failed: '⚠️ Kitendo hiki kilijaribiwa lakini kikashindwa. Huenda mabadiliko hayakuhifadhiwa.',
    request: 'Ombi: {id}',
    notAvailable: 'Haipo',
    record: 'Rekodi',
    type: 'Aina',
    name: 'Jina',
    user: 'Mtumiaji',
    ip: 'IP',
    timestamp: 'Tarehe na Saa',
    changes: 'Mabadiliko ({count})',
    relation: 'Uhusiano',
    context: 'Muktadha',
  },
  history: {
    title: 'Historia ya Rasilimali: {resource} #{id}',
    empty: 'Hakuna historia iliyopatikana kwa rasilimali hii.',
  },
};

export default auditTrail;
