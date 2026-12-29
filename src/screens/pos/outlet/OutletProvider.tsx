import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { UserOutlet } from '../../../api/modules/pos/counter/types';

// Port of live-repo pos/outlet/OutletProvider.tsx (the active outlet proformas work in).
type OutletContextValue = {
  activeOutlet: UserOutlet | null;
  setActiveOutlet: (outlet: UserOutlet | null) => void;
};

const OutletContext = createContext<OutletContextValue | undefined>(undefined);

export function useSalesOutlet() {
  const value = useContext(OutletContext);
  if (value === undefined) throw new Error('useSalesOutlet must be used within an OutletProvider');
  return value;
}

export function OutletProvider({ children }: { children: ReactNode }) {
  const [activeOutlet, setActiveOutlet] = useState<UserOutlet | null>(null);
  const value = useMemo(() => ({ activeOutlet, setActiveOutlet }), [activeOutlet]);
  return <OutletContext.Provider value={value}>{children}</OutletContext.Provider>;
}
