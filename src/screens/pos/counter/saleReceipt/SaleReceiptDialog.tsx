import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SegmentedButtons } from 'react-native-paper';
import type { Organization } from '../../../../auth/types';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../i18n';
import ReceiptPreviewOnScreen from '../../onScreenPreviews/ReceiptPreviewOnScreen';
import { useSaleDetails } from '../counterQueries';
import SaleReceipt from './SaleReceipt';

const t = dictionary.posExtra.counter.receipt;

type Tab = 'onscreen' | 'receipt';

type Props = {
  saleId: number;
  saleNo: string;
  organization: Organization;
  onClose: () => void;
};

// Port of the Receipt dialog in live-repo pos/counter/salesListItem/
// CounterSalesListItemAction.tsx. Below the lg breakpoint (every phone) web shows the
// Onscreen / Receipt tabs; the sale is fetched again each time the dialog opens.
export default function SaleReceiptDialog({ saleId, saleNo, organization, onClose }: Props) {
  const saleQuery = useSaleDetails(saleId);
  const sale = saleQuery.data;
  const [activeTab, setActiveTab] = useState<Tab>('onscreen');
  const [notice, setNotice] = useState('');
  // Web shows only a spinner while the sale is (re)fetched, e.g. right after a VFD post.
  const loaded = saleQuery.isFetching ? undefined : sale;

  return (
    <FullScreenDialog
      title={format(t.title, { saleNo: sale?.saleNo ?? saleNo })}
      closeLabel={t.close}
      onDismiss={onClose}
      loading={saleQuery.isFetching}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      header={
        loaded ? (
          <SegmentedButtons
            style={styles.tabs}
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as Tab)}
            buttons={[
              { value: 'onscreen', label: t.onscreen },
              { value: 'receipt', label: t.receipt },
            ]}
          />
        ) : undefined
      }
    >
      {saleQuery.isError ? (
        <ErrorState error={saleQuery.error} onRetry={() => void saleQuery.refetch()} />
      ) : null}
      {loaded && activeTab === 'onscreen' ? (
        <ReceiptPreviewOnScreen onClose={onClose} organization={organization} sale={loaded} />
      ) : null}
      {loaded && activeTab === 'receipt' ? (
        <SaleReceipt
          organization={organization}
          sale={loaded}
          onClose={onClose}
          onNotice={setNotice}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  tabs: { margin: 12 },
});
