import React, { useState } from 'react';
import { dictionary } from '../../../../../../../i18n';
import { formatAmount } from '../../budgetAmounts';
import ItemRowCard, { exchangeNote } from '../ItemRowCard';
import {
  formatTaskLabel,
  lineAmount,
  type SubcontractLine,
  type TaskOption,
} from '../budgetItemTypes';
import SubContractTasksTab from './SubContractTasksTab';

const tips = dictionary.tooltips;

type Props = {
  line: SubcontractLine;
  index: number;
  tasks: TaskOption[];
  onReplace: (index: number, line: SubcontractLine) => void;
  onRemove: (index: number) => void;
};

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/SubContractTasksRow.jsx:
// a subcontract task line (task, description, expense, quantity, rate, amount) that opens the
// line form in place to edit it.
export default function SubContractTasksRow({ line, index, tasks, onReplace, onRemove }: Props) {
  const [showForm, setShowForm] = useState(false);

  if (showForm) {
    return (
      <SubContractTasksTab
        line={line}
        tasks={tasks}
        onSubmitLine={(edited) => onReplace(index, edited)}
        onCloseEdit={() => setShowForm(false)}
      />
    );
  }

  const currencyCode = line.currency?.code;

  // WEB-QUIRK: the row's amount is quantity × rate in the line's currency (the summary tab
  // converts with the exchange rate).
  return (
    <ItemRowCard
      index={index}
      title={formatTaskLabel(line.project_task)}
      titleHint={tips.taskName2}
      description={line.description}
      values={[
        { label: tips.expenseName2, value: line.expense_ledger?.name ?? '' },
        {
          label: tips.quantity,
          value: `${Number(line.quantity ?? 0).toLocaleString()} ${line.project_task?.measurement_unit?.symbol ?? ''}`,
        },
        {
          label: tips.rate,
          value: formatAmount(Number(line.rate ?? 0), currencyCode),
          note: exchangeNote(line.exchange_rate),
        },
        { label: tips.amount, value: formatAmount(lineAmount(line), currencyCode), bold: true },
      ]}
      editLabel={tips.editSubcontractTask}
      removeLabel={tips.removeSubcontractTask}
      onEdit={() => setShowForm(true)}
      onRemove={() => onRemove(index)}
    />
  );
}
