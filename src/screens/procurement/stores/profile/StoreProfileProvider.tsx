import { useQuery } from '@tanstack/react-query';
import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { storesApi } from '../../../../api/modules/procurement/stores/services';
import type { Store } from '../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../auth/AuthProvider';

// Port of live-repo stores/[store_id]/StoreProfileProvider.jsx. Every store tab reads the
// selected (sub-)store from here, the way web tabs call useStoreProfile().
export type StoreProfileContextValue = {
  mainStore?: Store;
  activeStore?: Store;
  setActiveStore: (store: Store) => void;
  // Web storeArrays: the main store and every descendant, flattened.
  storeArrays: { storeIds: string[]; selectOptions: Store[] };
  isFetchingStore: boolean;
  refetchStore: () => void;
};

const StoreProfileContext = createContext<StoreProfileContextValue | null>(null);

export function useStoreProfile() {
  const value = useContext(StoreProfileContext);
  if (!value) throw new Error('useStoreProfile must be used inside StoreProfileProvider');
  return value;
}

const flatten = (store: Store): Store[] => [
  store,
  ...(store.children ?? []).flatMap((child) => flatten(child)),
];

export function storeProfileQueryKey(organizationId: number | string | undefined, id: number) {
  return ['procurement', organizationId, 'stores', 'show', id];
}

export function StoreProfileProvider({ id, children }: { id: number; children: ReactNode }) {
  const { authOrganization } = useAuth();
  const storeQuery = useQuery({
    queryKey: storeProfileQueryKey(authOrganization?.organization.id, id),
    queryFn: () => storesApi.show(id),
  });
  const mainStore = storeQuery.data;
  // null = follow the main store until the user picks a sub-store.
  const [selected, setSelected] = useState<Store | null>(null);

  const value = useMemo<StoreProfileContextValue>(() => {
    const all = mainStore ? flatten(mainStore) : [];
    const activeStore = (selected && all.find((store) => store.id === selected.id)) ?? mainStore;
    return {
      mainStore,
      activeStore,
      setActiveStore: setSelected,
      storeArrays: { storeIds: all.map((store) => String(store.id)), selectOptions: all },
      isFetchingStore: storeQuery.isFetching,
      refetchStore: () => void storeQuery.refetch(),
    };
  }, [mainStore, selected, storeQuery]);

  return <StoreProfileContext.Provider value={value}>{children}</StoreProfileContext.Provider>;
}
