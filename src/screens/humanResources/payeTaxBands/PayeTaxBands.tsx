import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import {
  payeTaxBandsApi,
  type PayeTaxBand,
} from '../../../api/modules/humanResources/payeTaxBands/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import PayeTaxBandForm from './PayeTaxBandForm';
import PayeTaxBandsListItem from './PayeTaxBandsListItem';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo PayeTaxBandActionTail (no permission gate on web).
function PayeTaxBandActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');
  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addPayeTaxBand}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <PayeTaxBandForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

// Port of live-repo PayeTaxBands (searchable, 50 per page).
export function PayeTaxBands() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  return (
    <ProsRqList<PayeTaxBand, Filters>
      title={dictionary.hr.payeTaxBands.list.title}
      queryKey={['humanResources', authOrganization?.organization.id, 'payeTaxBands']}
      fetchPage={payeTaxBandsApi.list}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<PayeTaxBandActionTail />}
      renderItem={(payeTaxBand) => <PayeTaxBandsListItem payeTaxBand={payeTaxBand} />}
      keyExtractor={(payeTaxBand) => String(payeTaxBand.id)}
      pageSize={50}
    />
  );
}
