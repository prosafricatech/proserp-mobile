import React, { useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { priceListsApi } from '../../../api/modules/pos/priceLists/services';
import type { PriceList } from '../../../api/modules/pos/priceLists/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import PriceListsActionTail from './PriceListsActionTail';
import PriceListsItem from './PriceListsItem';
import { priceListKeys } from './priceListQueries';

const x = dictionary.posExtra.masters.priceLists;

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

type Props = {
  // Web's fuel station price lists reuse this screen (GET /fuel-stations/fuel-pricelists).
  fuelPriceLists?: boolean;
};

// Port of live-repo pos/priceLists/PriceLists.tsx (route PriceLists): the searchable price
// lists, 10 per page.
export function PriceLists({ fuelPriceLists = false }: Props) {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<PriceList, Filters>
        title={x.title}
        queryKey={priceListKeys.list(authOrganization?.organization.id, fuelPriceLists)}
        fetchPage={(params) => priceListsApi.list(params, fuelPriceLists)}
        filters={filters}
        emptyFilters={emptyFilters}
        onFiltersChange={setFilters}
        actionTail={<PriceListsActionTail fuelPriceLists={fuelPriceLists} onNotice={setNotice} />}
        renderItem={(priceList) => (
          <PriceListsItem
            priceList={priceList}
            fuelPriceLists={fuelPriceLists}
            onNotice={setNotice}
          />
        )}
        keyExtractor={(priceList) => String(priceList.id)}
        pageSize={10}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
