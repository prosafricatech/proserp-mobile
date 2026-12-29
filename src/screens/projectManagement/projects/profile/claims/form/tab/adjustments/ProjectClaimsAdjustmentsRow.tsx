import React, { useState } from 'react';
import { useLedgerSelectOptions } from '../../../../../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../../../../../i18n';
import ItemRowCard from '../../../../budgets/budgetItems/ItemRowCard';
import {
  isDeduction,
  type ClaimAdjustmentLine,
  type ClaimLineFormHandle,
} from '../../claimFormLines';
import ProjectClaimsAdjustments from './ProjectClaimsAdjustments';

const sh = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

// Web adjustment.amount.toLocaleString(): a number gets grouping, the backend's strings show as
// they came.
const amountLabel = (amount: ClaimAdjustmentLine['amount']) => {
  if (amount === undefined || amount === null || amount === '') return '0';
  return typeof amount === 'number' ? amount.toLocaleString('en-US') : amount;
};

type Props = {
  // The line, with a "% of Gross" amount already following the current gross.
  adjustment: ClaimAdjustmentLine;
  index: number;
  grossAmount: number;
  onUpdate: (index: number, adjustment: ClaimAdjustmentLine) => void;
  onRemove: (index: number) => void;
  // Receives the open editor's handle (null once it closes), for "Add Item & Submit".
  formRef: (handle: ClaimLineFormHandle<ClaimAdjustmentLine> | null) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/form/tab/adjustments/
// ProjectClaimsAdjustmentsRow.tsx: one adjustment (number, type, description, complement ledger,
// amount or "pct% · amount") with edit (the line form in place) and remove.
export default function ProjectClaimsAdjustmentsRow({
  adjustment,
  index,
  grossAmount,
  onUpdate,
  onRemove,
  formRef,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const { ledgers } = useLedgerSelectOptions();

  if (showForm) {
    // Web gives the row's form no gross, so editing a "% of Gross" line always gave 0 and failed
    // validation; mobile passes the claim's gross.
    return (
      <ProjectClaimsAdjustments
        ref={formRef}
        adjustment={adjustment}
        grossAmount={grossAmount}
        onSubmitLine={(updated) => onUpdate(index, updated)}
        onCloseEdit={() => setShowForm(false)}
      />
    );
  }

  const complementLedger = ledgers.find(
    (ledger) => ledger.id === (adjustment.complement_ledger_id || adjustment.complement_ledger?.id)
  );
  const percentage = adjustment.percentage != null ? `${Number(adjustment.percentage)}% · ` : '';

  return (
    <ItemRowCard
      index={index}
      title={adjustment.description || '-'}
      titleHint={tips.description}
      subtitle={complementLedger?.name || '-'}
      subtitleHint={tips.complementLedger}
      values={[
        {
          label: tips.type,
          value: isDeduction(adjustment.type) ? sh.deductionSign : sh.additionSign,
        },
        { label: tips.amount, value: `${percentage}${amountLabel(adjustment.amount)}` },
      ]}
      editLabel={tips.editAdjustment}
      removeLabel={tips.removeAdjustment}
      onEdit={() => setShowForm(true)}
      onRemove={() => onRemove(index)}
    />
  );
}
