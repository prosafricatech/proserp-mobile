// Port of live-repo bioProduction/speciesTemplates/SpeciesTemplateListItem.tsx: a template's
// species name, how it is tracked, how many stages it has, its status and its edit / delete
// menu. Web's table row becomes a card.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { BioSpeciesTemplate } from '../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioStatusChip from '../shared/BioStatusChip';
import SpeciesTemplateItemActions from './SpeciesTemplateItemActions';

const text = dictionary.bioProduction.speciesTemplates;

type Props = { template: BioSpeciesTemplate; onNotice: (message: string) => void };

export default function SpeciesTemplateListItem({ template, onNotice }: Props) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={2}
            accessibilityLabel={`${text.labels.name}: ${template.name}`}
            style={[styles.name, { color: palette.textPrimary }]}
          >
            {template.name}
          </Text>
          <BioStatusChip status={template.status} />
          <SpeciesTemplateItemActions template={template} onNotice={onNotice} />
        </View>

        <View style={styles.field}>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {text.labels.trackingMode}
          </Text>
          <Text style={{ color: palette.textPrimary }}>
            {text.trackingModes[template.tracking_mode]}
          </Text>
        </View>
        <Text style={{ color: palette.textPrimary }}>
          {format(text.labels.stageCount, { count: template.stages_count ?? 0 })}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  field: { gap: 2 },
});
