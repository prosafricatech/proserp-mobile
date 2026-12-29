import type { ProductMovement } from '../../../../api/modules/procurement/stores/stock/services';
import { fixed2, upTo } from '../shared/reportHelpers';

// The rows and totals web ItemMovement's PDF, ItemMovementOnScreen and the Excel exporter all
// compute from the movements: the first movement is the opening balance, every other one
// updates the running balance.

export type ItemMovementRow = {
  date: string;
  reference?: string | null;
  description?: string | null;
  inQty: number | null;
  inRate: number | null;
  inAmount: number | null;
  outQty: number | null;
  outRate: number | null;
  // WEB-QUIRK: the opening row copies its reference here; it is never displayed.
  selling_price: number | string | null;
  outAmount: number | null;
  balanceQty: number;
  avgCost: number | null;
  balanceAmount: number;
  isOpeningBalance: boolean;
};

export function buildItemMovementRows(movements: ProductMovement[]) {
  const [openingBalanceTx, ...restTransactions] = movements;

  // Negative when more left the selected cost centers than came in.
  const openingQty = (openingBalanceTx?.quantity_in ?? 0) - (openingBalanceTx?.quantity_out ?? 0);
  const openingAvgCost = openingBalanceTx?.average_cost ?? 0;
  const openingAmount = openingQty * openingAvgCost;

  let cumulativeQty = openingQty;

  const tableRows: ItemMovementRow[] = [
    ...(openingBalanceTx
      ? [
          {
            date: openingBalanceTx.movement_date,
            reference: openingBalanceTx.reference,
            description: openingBalanceTx.description,
            inQty: null,
            inRate: null,
            inAmount: null,
            outQty: null,
            outRate: null,
            selling_price: openingBalanceTx.reference || null,
            outAmount: null,
            balanceQty: openingQty,
            avgCost: openingAvgCost || null,
            balanceAmount: openingAmount,
            isOpeningBalance: true,
          },
        ]
      : []),
    ...restTransactions.map((tx) => {
      const inAmt = tx.quantity_in * (tx.average_cost || 0);
      // WEB-QUIRK: `!== null`, so a missing selling price (undefined) gives NaN like web.
      const outAmt =
        tx.quantity_out *
        (tx.selling_price !== null ? (tx.selling_price as number) : tx.average_cost || 0);
      cumulativeQty += tx.quantity_in - tx.quantity_out;
      return {
        date: tx.movement_date,
        reference: tx.reference,
        description: tx.description,
        inQty: tx.quantity_in || null,
        inRate: tx.quantity_in ? (tx.average_cost ?? null) : null,
        inAmount: tx.quantity_in ? inAmt : null,
        outQty: tx.quantity_out || null,
        outRate: tx.quantity_out ? (tx.average_cost ?? null) : null,
        selling_price: tx.selling_price || null,
        outAmount: tx.selling_price || tx.quantity_out ? outAmt : null,
        balanceQty: cumulativeQty,
        avgCost: tx.average_cost || null,
        balanceAmount: cumulativeQty * (tx.average_cost || 0),
        isOpeningBalance: false,
      };
    }),
  ];

  const totalInQty = restTransactions.reduce((sum, tx) => sum + tx.quantity_in, 0);
  const totalInAmount = restTransactions.reduce(
    (sum, tx) => sum + tx.quantity_in * (tx.average_cost || 0),
    0
  );
  const totalOutQty = restTransactions.reduce((sum, tx) => sum + tx.quantity_out, 0);
  // Web totals the outward amount at average cost, while the rows use the selling price.
  const totalOutAmount = restTransactions.reduce(
    (sum, tx) => sum + tx.quantity_out * (tx.average_cost || 0),
    0
  );

  return { tableRows, totalInQty, totalInAmount, totalOutQty, totalOutAmount };
}

export const fmtQty = (value?: number | null) => (value == null ? '-' : upTo(value, 5));

export const fmtAmt = (value?: number | string | null) =>
  value == null ? '-' : fixed2(Number(value));
