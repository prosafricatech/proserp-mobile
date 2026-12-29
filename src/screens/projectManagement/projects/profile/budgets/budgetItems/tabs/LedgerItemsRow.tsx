import React, { useState } from 'react';
import { useLedgerSelectOptions } from '../../../../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../../../../i18n';
import { formatAmount } from '../../budgetAmounts';
import ItemRowCard, { exchangeNote } from '../ItemRowCard';
import {
  formatTaskLabel,
  lineAmount,
  type BudgetCostCenter,
  type LedgerLine,
  type TaskOption,
} from '../budgetItemTypes';
import LedgerItemsTab, { type LedgerItemFormHandle } from './LedgerItemsTab';

const tips = dictionary.tooltips;

type Props = {
  line: LedgerLine;
  index: number;
  tasks: TaskOption[];
  costCenter?: BudgetCostCenter;
  onReplace: (index: number, line: LedgerLine) => void;
  onRemove: (index: number) => void;
  onNotice: (message: string) => void;
  // Registers the row's edit form with the budget form ("Add & Submit").
  formRef?: React.Ref<LedgerItemFormHandle>;
};

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/LedgerItemsRow.jsx:
// an expense line (ledger, bound task, description, quantity, rate, amount) that opens the line
// form in place to edit it.
export default function LedgerItemsRow({
  line,
  index,
  tasks,
  costCenter,
  onReplace,
  onRemove,
  onNotice,
  formRef,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const { ledgers } = useLedgerSelectOptions();

  if (showForm) {
    return (
      <LedgerItemsTab
        line={line}
        tasks={tasks}
        costCenter={costCenter}
        onSubmitLine={(edited) => onReplace(index, edited)}
        onCloseEdit={() => setShowForm(false)}
        onNotice={onNotice}
        ref={formRef}
      />
    );
  }

  const ledger = line.ledger || ledgers.find((option) => option.id === line.ledger_id);
  const boundTask =
    line.selectedItemable || tasks.find((task) => task.id === line.budget_itemable_id) || null;
  const currencyCode = line.currency?.code;

  // WEB-QUIRK: the row's amount is quantity × rate in the line's currency (the summary tab
  // converts with the exchange rate).
  return (
    <ItemRowCard
      index={index}
      title={ledger?.name ?? ''}
      titleHint={tips.expenseName2}
      subtitle={formatTaskLabel(boundTask)}
      subtitleHint={tips.boundToTask}
      description={line.description}
      values={[
        {
          label: tips.quantity,
          value: `${Number(line.quantity || 0).toLocaleString()} ${line.measurement_unit?.symbol || ''}`,
        },
        {
          label: tips.rate,
          value: formatAmount(Number(line.rate || 0), currencyCode),
          note: exchangeNote(line.exchange_rate),
        },
        { label: tips.amount, value: formatAmount(lineAmount(line), currencyCode), bold: true },
      ]}
      editLabel={tips.editExpenseItem}
      removeLabel={tips.removeExpenseItem}
      onEdit={() => setShowForm(true)}
      onRemove={() => onRemove(index)}
    />
  );
}
