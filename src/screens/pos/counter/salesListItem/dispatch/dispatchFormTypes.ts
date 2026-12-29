import type { DispatchItemPayload } from '../../../../../api/modules/pos/sales/deliveryNotes/services';

// A row of the dispatch form (web DispatchItem). Its available / current balances come from
// useDispatchBalances and are added to the row when the form validates and submits.
export type DispatchFormItem = Omit<DispatchItemPayload, 'available_balance' | 'current_balance'>;

// Web SalesDispatchForm DispatchFormValues.
export type DispatchFormValues = {
  sale_id: number;
  id?: number;
  dispatch_from: string;
  destination: string;
  vehicle_information: string;
  driver_information: string;
  remarks: string;
  dispatch_date: string;
  items: DispatchFormItem[];
};
