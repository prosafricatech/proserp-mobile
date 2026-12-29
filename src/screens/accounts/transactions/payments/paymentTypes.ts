import {
  paymentsApi,
  type Payment,
  type PaymentItem,
} from '../../../../api/modules/accounts/transactions/payments/services';

// GET /accounts/payments/{id} with the fields the payment form, item actions and voucher read
// beyond the shared Payment type (web PaymentFormDialogContent PaymentData, PaymentOnScreenPreview
// Transaction and PayrollPaymentLinesSwitch).

export type PaymentDetailsItem = PaymentItem & {
  item_form_ledger_currency_id?: number;
  relatable_id?: number | null;
  relatable_kind?: string | null;
};

export type PaymentDetails = Omit<Payment, 'items' | 'cost_centers' | 'currency'> & {
  items: PaymentDetailsItem[];
  cost_centers: { id: number; name: string; type?: string }[];
  currency: Payment['currency'] & { symbol?: string; name_plural?: string };
  // A payroll net-salary payment (one line per employee).
  payroll_salary_payment?: boolean;
  // Matched in a bank reconciliation: only the cost centers can change.
  is_reconciled?: boolean;
  system_source?: string | null;
};

export async function fetchPaymentDetails(id: number) {
  return (await paymentsApi.show(id)) as PaymentDetails;
}
