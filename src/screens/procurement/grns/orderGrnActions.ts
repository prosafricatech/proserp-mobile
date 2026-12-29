import { useSyncExternalStore } from 'react';
import type { OrderGrn } from '../../../api/modules/procurement/grns/services';

// Web PurchaseOrderListItem shares listItemContext between PurchaseOrderGrns (the GRN rows and
// their buttons) and PurchaseOrderGrnsItemAction (the dialogs those buttons open). Both mobile
// components only receive `order`, so the selected GRN and the open dialog live here, keyed by
// order id.

export type OrderGrnDialog = 'unreceive' | 'edit' | 'attachments' | 'view';
export type OrderGrnAction = { grn: OrderGrn; dialog: OrderGrnDialog };

const actions = new Map<number, OrderGrnAction>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function openOrderGrnDialog(orderId: number, grn: OrderGrn, dialog: OrderGrnDialog) {
  actions.set(orderId, { grn, dialog });
  listeners.forEach((listener) => listener());
}

export function closeOrderGrnDialog(orderId: number) {
  if (!actions.delete(orderId)) return;
  listeners.forEach((listener) => listener());
}

export function useOrderGrnAction(orderId: number) {
  return useSyncExternalStore(subscribe, () => actions.get(orderId) ?? null);
}
