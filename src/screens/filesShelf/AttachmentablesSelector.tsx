// Port of live-repo filesShelf/AttachmentablesSelector.tsx: the shelf's "Related To" filter, the
// kinds of documents whose files to show. Web hardcodes the option names in English and sorts
// them by name; mobile reads them from the dictionary and sorts them by the shown name. The
// values are what the list sends as attachmentables[].

import React from 'react';
import { dictionary } from '../../i18n';
import MultiSelect, { type MultiOption } from '../../components/form/MultiSelect';

const t = dictionary.admin.filesShelf;

type Attachmentable = keyof typeof t.attachmentables;

// Web's options, in web's order before sorting.
const ATTACHMENTABLES: Attachmentable[] = [
  'payment',
  'receipt',
  'journal_voucher',
  'fund_transfer',
  'purchase_order',
  'grn',
  'sale',
  'project',
  'project_subcontract',
  'delivery_note',
  'requisition',
  'proforma_invoice',
  'asset_detail',
  'budget',
];

const OPTIONS: MultiOption<string>[] = ATTACHMENTABLES.map((value) => ({
  value,
  label: t.attachmentables[value],
})).sort((a, b) => a.label.localeCompare(b.label));

type Props = {
  value: string[];
  onChange: (values: string[]) => void;
};

export default function AttachmentablesSelector({ value, onChange }: Props) {
  // Web shows the picked options in the options' order and adds a new pick after them.
  const picked = OPTIONS.filter((option) => value.includes(option.value)).map(
    (option) => option.value
  );

  return (
    <MultiSelect
      label={t.list.labels.relatedTo}
      options={OPTIONS}
      value={picked}
      onChange={onChange}
    />
  );
}
