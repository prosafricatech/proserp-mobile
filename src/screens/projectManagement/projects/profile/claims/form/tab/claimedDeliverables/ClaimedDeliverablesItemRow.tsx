import React, { useState } from 'react';
import { useLedgerSelectOptions } from '../../../../../../../../components/form/LedgerSelect';
import { dictionary, format } from '../../../../../../../../i18n';
import type { FlatDeliverable } from '../../../../../../shared/flatten';
import ItemRowCard, { type RowValue } from '../../../../budgets/budgetItems/ItemRowCard';
import {
  twoDecimals,
  type ClaimDeliverableLine,
  type ClaimLineFormHandle,
} from '../../claimFormLines';
import ClaimedDeliverablesItemForm from './ClaimedDeliverablesItemForm';

const t = dictionary.projectManagement.claims.claimedDeliverables;
const tips = dictionary.tooltips;

type Props = {
  line: ClaimDeliverableLine;
  index: number;
  deliverables: FlatDeliverable[];
  currencyId: number | null;
  claimDate: string;
  vatPercentage: number;
  onUpdate: (index: number, line: ClaimDeliverableLine) => void;
  onRemove: (index: number) => void;
  // Receives the open editor's handle (null once it closes), for "Add Item & Submit".
  formRef: (handle: ClaimLineFormHandle<ClaimDeliverableLine> | null) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/form/tab/claimedDeliverables/
// ClaimedDeliverablesItemRow.tsx: one claimed deliverable (number, deliverable, revenue ledger,
// remarks, quantity @ rate, VAT, line total) with edit (the line form in place) and remove.
export default function ClaimedDeliverablesItemRow({
  line,
  index,
  deliverables,
  currencyId,
  claimDate,
  vatPercentage,
  onUpdate,
  onRemove,
  formRef,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const { ledgers } = useLedgerSelectOptions();

  if (showForm) {
    return (
      <ClaimedDeliverablesItemForm
        ref={formRef}
        line={line}
        deliverables={deliverables}
        currencyId={currencyId}
        claimDate={claimDate}
        onSubmitLine={(updated) => onUpdate(index, updated)}
        onCloseEdit={() => setShowForm(false)}
      />
    );
  }

  const vatFactor = vatPercentage * 0.01;
  const revenueLedger = ledgers.find(
    (ledger) => ledger.id === (line.revenue_ledger_id || line.revenue_ledger?.id)
  );
  // Web reads project_deliverable.description and contract_rate without a guard (a line without
  // a deliverable crashed the form); mobile falls back to '-' and 0.
  const deliverableName =
    line.deliverable?.description || line.project_deliverable?.description || '-';
  const quantity = Number(line.certified_quantity ?? 0);
  // WEB-QUIRK: lines added in the form carry no unit (the form keeps the unit for its own label),
  // so only saved lines show one.
  const unitSymbol = line.unit_symbol || line.measurement_unit?.symbol || '';
  // The row shows the rate typed in the line form, the summary the contract rate.
  const rate = Number(line.rate || line.project_deliverable?.contract_rate || 0);

  const values: RowValue[] = [
    {
      label: tips.quantity,
      value: `${twoDecimals(quantity)} ${unitSymbol}`.trim(),
      note: `@ ${twoDecimals(rate)}`,
    },
  ];
  // WEB-QUIRK: the VAT column shows the VAT on one unit (rate × VAT), not on the line.
  if (vatFactor) values.push({ label: tips.vatAmount, value: twoDecimals(rate * vatFactor) });
  values.push({
    label: format(t.tooltips.lineTotal, {
      quantity: twoDecimals(quantity),
      rate: twoDecimals(rate),
      vat: vatFactor ? format(t.tooltips.vatSuffix, { percentage: String(vatPercentage) }) : '',
    }),
    value: twoDecimals(quantity * rate * (1 + vatFactor)),
    bold: true,
  });

  return (
    <ItemRowCard
      index={index}
      title={deliverableName}
      titleHint={tips.projectDeliverable}
      subtitle={revenueLedger?.name || '-'}
      subtitleHint={tips.revenueLedger}
      description={line.remarks}
      values={values}
      editLabel={tips.editTask}
      removeLabel={tips.removeTask}
      onEdit={() => setShowForm(true)}
      onRemove={() => onRemove(index)}
    />
  );
}
