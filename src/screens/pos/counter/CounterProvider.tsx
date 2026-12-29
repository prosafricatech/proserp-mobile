import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Counter, UserOutlet } from '../../../api/modules/pos/counter/types';
import type { SalesOrder } from '../../../api/modules/pos/sales/types';

// Port of live-repo pos/counter/CounterProvider.tsx (state only). The subscription and
// permission gates web renders here belong to the SalesCounter screen on mobile.
export type ActiveSalesOrder = SalesOrder | { transaction_date: string };

export type CounterContextValue = {
  activeSalesOrder: ActiveSalesOrder;
  setActiveSalesOrder: React.Dispatch<React.SetStateAction<ActiveSalesOrder>>;
  activeCounter: Counter | null;
  setActiveCounter: React.Dispatch<React.SetStateAction<Counter | null>>;
  outlet: UserOutlet | null;
  setOutlet: React.Dispatch<React.SetStateAction<UserOutlet | null>>;
};

const CounterContext = createContext<CounterContextValue | null>(null);

export function useCounter() {
  const value = useContext(CounterContext);
  if (!value) throw new Error('useCounter must be used inside CounterProvider');
  return value;
}

export function CounterProvider({ children }: { children: ReactNode }) {
  const [activeSalesOrder, setActiveSalesOrder] = useState<ActiveSalesOrder>(() => ({
    transaction_date: new Date().toISOString(),
  }));
  const [activeCounter, setActiveCounter] = useState<Counter | null>(null);
  const [outlet, setOutlet] = useState<UserOutlet | null>(null);
  const value = useMemo(
    () => ({
      activeSalesOrder,
      setActiveSalesOrder,
      activeCounter,
      setActiveCounter,
      outlet,
      setOutlet,
    }),
    [activeSalesOrder, activeCounter, outlet]
  );
  return <CounterContext.Provider value={value}>{children}</CounterContext.Provider>;
}
