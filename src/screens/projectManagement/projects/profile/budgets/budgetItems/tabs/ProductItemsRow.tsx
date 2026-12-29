import React, { useState } from 'react';
import { dictionary } from '../../../../../../../i18n';
import { formatAmount } from '../../budgetAmounts';
import ItemRowCard, { exchangeNote } from '../ItemRowCard';
import {
  formatTaskLabel,
  lineAmount,
  type BudgetCostCenter,
  type ProductLine,
  type TaskOption,
} from '../budgetItemTypes';
import ProductItemsTab from './ProductItemsTab';

const tips = dictionary.tooltips;

type Props = {
  line: ProductLine;
  index: number;
  tasks: TaskOption[];
  costCenter?: BudgetCostCenter;
  onReplace: (index: number, line: ProductLine) => void;
  onRemove: (index: number) => void;
  onNotice: (message: string) => void;
};

// Port of live-repo projectManagement/projects/profile/budgets/budgetItems/tabs/ProductItemsRow.jsx:
// a product line (product, bound task, description, quantity, rate, amount, alternative
// products) that opens the line form in place to edit it.
export default function ProductItemsRow({
  line,
  index,
  tasks,
  costCenter,
  onReplace,
  onRemove,
  onNotice,
}: Props) {
  const [showForm, setShowForm] = useState(false);

  if (showForm) {
    return (
      <ProductItemsTab
        line={line}
        tasks={tasks}
        costCenter={costCenter}
        onSubmitLine={(edited) => onReplace(index, edited)}
        onCloseEdit={() => setShowForm(false)}
        onNotice={onNotice}
      />
    );
  }

  const boundTask =
    line.selectedItemable || tasks.find((task) => task.id === line.budget_itemable_id) || null;
  const currencyCode = line.currency?.code;
  const unitSymbol = line.unit_symbol
    ? line.unit_symbol
    : line.measurement_unit?.symbol
      ? line.measurement_unit.symbol
      : line.product?.unit_symbol || '';

  // WEB-QUIRK: the row's amount is quantity × rate in the line's currency (the summary tab
  // converts with the exchange rate).
  return (
    <ItemRowCard
      index={index}
      title={line.product_name || line.product?.name || ''}
      titleHint={tips.productName2}
      subtitle={formatTaskLabel(boundTask)}
      subtitleHint={tips.boundToTask}
      description={line.description}
      values={[
        {
          label: tips.quantity,
          value: `${Number(line.quantity || 0).toLocaleString()} ${unitSymbol}`,
        },
        {
          label: tips.rate,
          value: formatAmount(Number(line.rate || 0), currencyCode),
          note: exchangeNote(line.exchange_rate),
        },
        { label: tips.amount, value: formatAmount(lineAmount(line), currencyCode), bold: true },
      ]}
      chips={(line.alternative_products || []).map((product) => product.name)}
      chipsHint={tips.alternativeProducts}
      editLabel={tips.editProductItem}
      removeLabel={tips.removeProductItem}
      onEdit={() => setShowForm(true)}
      onRemove={() => onRemove(index)}
    />
  );
}
