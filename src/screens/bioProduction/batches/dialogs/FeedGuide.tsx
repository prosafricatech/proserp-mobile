// Port of live-repo bioProduction/batches/dialogs/FeedGuide.tsx: what the species template's
// feeding table recommends feeding the batch for a day, from its animals, their weight and the
// rate for that weight, so whoever feeds has the figure beside the form. Shows nothing when the
// template has no table or the batch has no weight to work from.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { Batch } from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import InlineAlert from '../../../../components/common/InlineAlert';
import { bioKeys } from '../../bioQueries';
import { fromGrams, normalizeUnit } from '../../shared/weightUnit';

const t = dictionary.bioProduction.batches.dialogs.input;

const num = (value: number, digits = 1) =>
  Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });

export default function FeedGuide({ batch }: { batch: Batch }) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const { data } = useQuery({
    queryKey: bioKeys.batches.feedGuide(organizationId, batch.id, batch.current_quantity),
    queryFn: () => batchesApi.feedProjection(batch.id, { days: 1 }),
    enabled: organizationId != null,
    retry: false,
  });

  const plan = data?.batches?.[0];
  if (!data || !plan || data.total_kg <= 0) return null;

  const unit = normalizeUnit(batch.species_template?.weight_unit);
  const feeds = data.feeds
    .map((feed) =>
      `${num(feed.kg, 2)} kg ${feed.key === 'unassigned' || !feed.name ? '' : feed.name}`.trim()
    )
    .join(' + ');
  const rate = plan.stages[0]?.rate_pct;

  return (
    <InlineAlert severity="info">
      <Text style={styles.strong}>{format(t.feedGuide, { feeds })}</Text>
      {rate != null ? (
        <Text style={styles.caption}>
          {'\n'}
          {format(t.feedGuideBasis, {
            rate: num(rate, 2),
            weight: `${num(fromGrams(plan.weight_now_g, unit), 2)} ${unit}`,
            count: num(Number(batch.current_quantity), 0),
          })}
        </Text>
      ) : null}
    </InlineAlert>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: fonts.semiBold, fontSize: 14 },
  caption: { fontSize: 12 },
});
