// Port of the page inside live-repo bioProduction/batches/Batches.tsx: FarmFirstPage
// (batches.pageTitle) around BatchesList, the chosen farm's batches on the shared BioMasterList:
// searchable (batch number or unit) and paged 10 at a time, filtered by status and by the stage a
// batch is in now, with the "new batch" button for those who may create batches. The page gate
// is Batches.tsx.
//
// Web's two filters sit in the list's toolbar; here they share a row under the search. The
// page's notices show in the root portal, so the "batch saved" message stays in view on the new
// batch's page, which opens once it is saved.

import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { batchesApi } from '../../../api/modules/bioProduction/batches/services';
import { speciesTemplatesApi } from '../../../api/modules/bioProduction/speciesTemplates/services';
import type { Batch, BioFarm } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import FarmFirstPage from '../shared/FarmFirstPage';
import { useBioAccess } from '../shared/useBioAccess';
import BatchActionTail from './BatchActionTail';
import BatchListItem from './BatchListItem';

const text = dictionary.bioProduction.batches;

// Web sends each filter only once it is chosen.
type Filters = { farm_id: number; status?: string; stage?: string };

export default function BatchesContent() {
  const [notice, setNotice] = useState('');

  return (
    <View style={styles.screen}>
      <FarmFirstPage title={text.pageTitle}>
        {(farm) => <BatchesList farm={farm} onNotice={setNotice} />}
      </FarmFirstPage>

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

type ListProps = { farm: BioFarm; onNotice: (message: string) => void };

function BatchesList({ farm, onNotice }: ListProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const access = useBioAccess().batches;
  const [status, setStatus] = useState('');
  const [stage, setStage] = useState('');

  // The stage names the species templates use, in the order the stages come, to filter by the
  // stage a batch is in now.
  const templatesQuery = useQuery({
    queryKey: bioKeys.speciesTemplates.stages(organizationId),
    queryFn: () => speciesTemplatesApi.list({ limit: 1000 }),
    enabled: organizationId != null,
  });
  const stageOptions = useMemo(() => {
    const first = new Map<string, number>();
    (templatesQuery.data?.data ?? []).forEach((template) =>
      (template.stages ?? []).forEach((each) => {
        const sequence = Number(each.sequence ?? 0);
        first.set(each.name, Math.min(first.get(each.name) ?? sequence, sequence));
      })
    );

    return Array.from(first.entries())
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([name]) => ({ value: name, label: name }));
  }, [templatesQuery.data]);

  const filters: Filters = {
    farm_id: farm.id,
    status: status || undefined,
    stage: stage || undefined,
  };

  // The list reads the page numbers to know where it ends; a page that leaves them out has them
  // worked out from its total (web JumboRqList reads `data` and `total`).
  const fetchPage = async (params: ProsRqPageRequest<Filters>) => {
    const page = await batchesApi.list(params);

    return {
      data: page.data ?? [],
      current_page: page.current_page ?? params.page,
      last_page:
        page.last_page ??
        (page.total != null ? Math.max(1, Math.ceil(page.total / params.limit)) : undefined),
      next_page_url: page.next_page_url,
    };
  };

  const toolbar = (
    <View style={styles.filters}>
      <View style={styles.flex}>
        <BioSelect
          label={text.tables.status}
          options={[
            { value: 'on progress', label: text.status['on progress'] },
            { value: 'closed', label: text.status.closed },
          ]}
          value={status}
          onChange={(value) => setStatus(String(value))}
        />
      </View>
      <View style={styles.flex}>
        <BioSelect
          label={text.tables.stage}
          loading={templatesQuery.isLoading}
          options={stageOptions}
          value={stage}
          onChange={(value) => setStage(String(value))}
        />
      </View>
    </View>
  );

  return (
    <ProsRqList<Batch, Filters>
      title=""
      queryKey={bioKeys.batches.list(organizationId)}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={{ farm_id: farm.id }}
      onFiltersChange={(next) => {
        setStatus(next.status ?? '');
        setStage(next.stage ?? '');
      }}
      pageSize={10}
      searchPlaceholder={text.searchPlaceholder}
      actionTail={access.create ? <BatchActionTail farm={farm} onNotice={onNotice} /> : undefined}
      toolbar={toolbar}
      renderItem={(batch) => <BatchListItem batch={batch} onNotice={onNotice} />}
      keyExtractor={(batch) => String(batch.id)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  filters: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
