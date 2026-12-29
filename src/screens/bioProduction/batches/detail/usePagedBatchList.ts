// Port of live-repo bioProduction/batches/usePagedBatchList.ts: one page at a time of a batch's
// inputs, costs, mortality or produce, newest first from the server. The query key starts with
// the list and the batch id (bioKeys.batches.inputs(org, id, params) and the like), so a batch
// action refreshes every page of the list (batchActionKeys).

import { useQuery, type QueryKey } from '@tanstack/react-query';
import { useState } from 'react';
import type { PagedBatchList } from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';

/** A bioKeys.batches list key (inputs, expenses, mortalities, produce). */
type KeyOf = (
  organizationId: number | string | undefined,
  batchId: number,
  params: Record<string, unknown>
) => QueryKey;

export function usePagedBatchList<T>(
  batchId: number,
  keyOf: KeyOf,
  fetcher: (batchId: number, params: Record<string, unknown>) => Promise<PagedBatchList<T>>,
  filters: Record<string, unknown> = {}
) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);

  const query = useQuery({
    queryKey: keyOf(organizationId, batchId, { ...filters, page, limit }),
    queryFn: () => fetcher(batchId, { ...filters, page: page + 1, limit }),
    enabled: organizationId != null,
    placeholderData: (previous) => previous,
  });
  const data = query.data;

  // Removing the last row of a page leaves it empty: step back one. Web does this in an effect;
  // mobile adjusts while rendering, and only on the page's own answer (not the previous page's
  // stand-in while it loads), so it steps back once.
  if (data && !query.isPlaceholderData && data.data.length === 0 && page > 0) {
    setPage(page - 1);
  }

  return {
    rows: data?.data ?? [],
    total: data?.total ?? 0,
    /** The whole response, for the totals that ride along with a page. */
    response: data,
    query,
    page,
    limit,
    setPage,
    setLimit: (next: number) => {
      setLimit(next);
      setPage(0);
    },
  };
}
