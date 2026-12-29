import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { measurementUnitsApi } from '../../../../../api/modules/masters/measurementUnits/services';
import { posSalesApi } from '../../../../../api/modules/pos/sales/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { counterKeys } from '../../counterQueries';
import { deliveryKeys } from '../dispatch/deliveryQueries';

// Query keys of the sale Invoices / Adjustments tabs: ['pos', organizationId, '<resource>', ...].
// Web used ['SaleInvoices', { saleId }], ['invoice' | 'invoices', { id }],
// ['SaleAdjustments', { saleId }], ['adjustmentdetails' | 'adjustmentsDetails', { id, type }],
// ['saleDeliveryNotes', { saleId }], ['sale', { id }], ['counterSales'] and ['transactions'].
// The sale, the counter list and the delivery notes use the counter's and dispatch tab's keys.
export function useInvoiceKeys() {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  return useMemo(
    () => ({
      allSaleInvoices: ['pos', organizationId, 'saleInvoices'] as QueryKey,
      saleInvoices: (saleId: number): QueryKey => ['pos', organizationId, 'saleInvoices', saleId],
      invoice: (id: number): QueryKey => ['pos', organizationId, 'invoice', id],
      allSaleAdjustments: ['pos', organizationId, 'saleAdjustments'] as QueryKey,
      saleAdjustments: (saleId: number): QueryKey => [
        'pos',
        organizationId,
        'saleAdjustments',
        saleId,
      ],
      adjustment: (type: string, id: number): QueryKey => [
        'pos',
        organizationId,
        'adjustment',
        type,
        id,
      ],
      saleDeliveryNotes: (saleId: number): QueryKey =>
        deliveryKeys.saleDeliveryNotes(organizationId, saleId),
      allSales: ['pos', organizationId, 'sale'] as QueryKey,
      sale: (id: number): QueryKey => counterKeys.sale(organizationId, id),
      counterSales: counterKeys.counterSales(organizationId) as QueryKey,
      termsAndInstructions: ['pos', organizationId, 'termsAndInstructions'] as QueryKey,
      // The masters key procurement also uses for every unit, so adding a unit refreshes it.
      measurementUnits: ['masters', organizationId, 'measurementUnits', 'all'] as QueryKey,
      // The accounts transactions list (web ['transactions']) that also lists these notes.
      transactions: ['accounts', organizationId, 'transactions'] as QueryKey,
    }),
    [organizationId]
  );
}

type InvalidateOptions = {
  // The sale whose tabs changed; without it (accounts transactions) every sale's tabs refresh.
  saleId?: number;
  invoices?: boolean;
  adjustments?: boolean;
  deliveryNotes?: boolean;
  transactions?: boolean;
  extra?: QueryKey[];
};

// After an invoice or adjustment mutation: the affected tabs, the sale and the counter list.
export function useInvalidateSaleDocuments() {
  const queryClient = useQueryClient();
  const keys = useInvoiceKeys();
  return useCallback(
    ({
      saleId,
      invoices,
      adjustments,
      deliveryNotes,
      transactions,
      extra = [],
    }: InvalidateOptions) => {
      const targets: QueryKey[] = [
        keys.counterSales,
        saleId ? keys.sale(saleId) : keys.allSales,
        ...extra,
      ];
      if (invoices) targets.push(saleId ? keys.saleInvoices(saleId) : keys.allSaleInvoices);
      if (adjustments)
        targets.push(saleId ? keys.saleAdjustments(saleId) : keys.allSaleAdjustments);
      if (deliveryNotes && saleId) targets.push(keys.saleDeliveryNotes(saleId));
      if (transactions) targets.push(keys.transactions);
      targets.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
    },
    [queryClient, keys]
  );
}

// Web posServices.getTermsandInstructions (GET /terms-and-instructions): free-text suggestions.
export function useTermsAndInstructions() {
  const keys = useInvoiceKeys();
  return useQuery({
    queryKey: keys.termsAndInstructions,
    queryFn: async () => {
      const data = await posSalesApi.termsAndInstructions();
      return Array.isArray(data)
        ? data.filter((value): value is string => typeof value === 'string')
        : [];
    },
  });
}

// Web MeasurementSelector's ['measurementUnitsOptions'] (GET /masters/all_measurement_units).
export function useMeasurementUnits() {
  const keys = useInvoiceKeys();
  return useQuery({ queryKey: keys.measurementUnits, queryFn: measurementUnitsApi.listAll });
}

// Web MeasurementSelector option label.
export const unitLabel = (unit: { name: string; symbol: string }) =>
  unit.name !== unit.symbol ? `${unit.name} (${unit.symbol})` : unit.name;

// Web `toLocaleString('en-US', { style: 'currency', currency })`; an unknown code falls back
// to "CODE 1,234.00" instead of throwing.
export const currencyAmount = (value: number, code?: string) => {
  try {
    return Number(value || 0).toLocaleString('en-US', {
      style: 'currency',
      currency: code || 'USD',
    });
  } catch {
    return `${code ?? ''} ${Number(value || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`.trim();
  }
};

// Text fields hold strings; web's parseFloat(value.replace(/,/g, '')) || 0.
export const parseAmount = (value: unknown) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const parsed = parseFloat(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};
