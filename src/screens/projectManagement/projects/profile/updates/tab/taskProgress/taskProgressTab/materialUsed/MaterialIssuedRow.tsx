// Port of live-repo projectManagement/projects/profile/updates/tab/taskProgress/taskProgressTab/
// materialUsed/MaterialIssuedRow.jsx: one material of a task progress line (number, product,
// store, quantity with its unit, remarks) with "Edit item", which opens MaterialIssuedForm in its
// place, and "Remove item".
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import type { Project } from '../../../../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../../../../i18n';
import { fonts } from '../../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../../theme/ThemeProvider';
import { materialUnit, type MaterialLine, type TaskLine } from '../../../../updateLines';
import MaterialIssuedForm from './MaterialIssuedForm';

const tips = dictionary.tooltips;

type Props = {
  material: MaterialLine;
  index: number;
  line: TaskLine;
  lineIndex: number;
  lines: TaskLine[];
  project: Project;
  onApply: (material: MaterialLine, index: number) => void;
  onRemove: (index: number) => void;
};

export default function MaterialIssuedRow({
  material,
  index,
  line,
  lineIndex,
  lines,
  project,
  onApply,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  if (showForm) {
    return (
      <MaterialIssuedForm
        line={line}
        lineIndex={lineIndex}
        lines={lines}
        project={project}
        material={material}
        index={index}
        onApply={onApply}
        onCloseEdit={() => setShowForm(false)}
      />
    );
  }

  return (
    <View>
      <Divider />
      <View style={styles.row}>
        <Text style={[styles.number, { color: palette.textSecondary }]}>{index + 1}.</Text>
        <View style={styles.body}>
          <Text
            style={[styles.product, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.product}: ${material.product?.name ?? ''}`}
          >
            {material.product?.name}
          </Text>
          <Text
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.store}: ${material.store?.name ?? ''}`}
          >
            {material.store?.name}
          </Text>
          <Text
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.quantity}: ${material.quantity ?? ''} ${materialUnit(material)}`}
          >
            {material.quantity} {materialUnit(material)}
          </Text>
          {material.remarks ? (
            <Text
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.remarks}: ${material.remarks}`}
            >
              {material.remarks}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editItem}
          onPress={() => setShowForm(true)}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeItem}
          onPress={() => onRemove(index)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  number: { width: 28, paddingTop: 12 },
  body: { flex: 1, gap: 2, paddingTop: 10, minWidth: 0 },
  product: { fontFamily: fonts.medium },
});
