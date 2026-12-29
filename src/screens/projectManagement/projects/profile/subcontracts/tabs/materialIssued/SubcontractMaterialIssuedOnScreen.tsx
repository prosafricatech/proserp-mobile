// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// SubContractMaterialIssuedOnScreen.jsx: a material issue on screen. The title and proforma
// number, the issue details, the materials table with its count, then the subcontractor and
// project information.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { MaterialIssued } from '../../../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../../../auth/types';
import { documentColors } from '../../../../../../../components/documents/documentHtml';
import { dictionary } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../dashboard/format';

const t = dictionary.projectManagement.subcontracts.materialIssued;

// Web formatQuantity: up to four decimals, '0' when empty.
const formatQuantity = (value: unknown) => {
  if (typeof value === 'number') {
    return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
  }
  return value ? String(value) : '0';
};

// Web shows the contact info as it comes.
const contactText = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : JSON.stringify(value);

type Props = {
  materialIssued: MaterialIssued;
  organization: Organization;
};

export default function SubcontractMaterialIssuedOnScreen({ materialIssued, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const { main: mainColor, contrast: contrastText } = documentColors(organization);
  const headerColor = isDark ? '#29f096' : mainColor;
  const items = materialIssued.items ?? [];
  const subcontractor = materialIssued.subcontract?.subcontractor;
  const project = materialIssued.subcontract?.project;

  const detail = (label: string, value?: string | null) => (
    <View style={styles.detail}>
      <Text style={[styles.detailLabel, { color: headerColor }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: palette.textPrimary }]}>{value ?? ''}</Text>
    </View>
  );

  return (
    <View style={styles.document}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{t.subcontractMaterialsIssued}</Text>
        {/* WEB-QUIRK: web shows the proforma number here. */}
        {materialIssued.proformaNo ? (
          <Text style={[styles.number, { color: palette.textPrimary }]}>
            {materialIssued.proformaNo}
          </Text>
        ) : null}
      </View>

      <View style={styles.details}>
        {detail(t.issueNo, materialIssued.issueNo)}
        {detail(
          t.issueDate,
          materialIssued.issue_date ? readableDate(materialIssued.issue_date) : ''
        )}
        {detail(t.project, project?.name)}
        {detail(t.reference, materialIssued.reference)}
        {detail(t.subcontractNo, materialIssued.subcontract?.subcontractNo)}
        {detail(t.subcontractorName, subcontractor?.name)}
      </View>

      <Divider style={styles.divider} />

      <Text style={[styles.sectionTitle, { color: headerColor }]}>{t.materialsUsedUpper}</Text>

      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableRow, { backgroundColor: mainColor }]}>
          <Text style={[styles.headCell, styles.serial, { color: contrastText }]}>S/N</Text>
          <Text style={[styles.headCell, styles.material, { color: contrastText }]}>
            {t.material}
          </Text>
          <Text style={[styles.headCell, styles.unit, { color: contrastText }]}>{t.unit}</Text>
          <Text style={[styles.headCell, styles.quantity, { color: contrastText }]}>
            {t.quantity}
          </Text>
        </View>

        {items.map((item, index) => (
          <View
            key={item.id ?? index}
            style={[
              styles.tableRow,
              { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
            ]}
          >
            <Text style={[styles.cell, styles.serial, { color: palette.textPrimary }]}>
              {index + 1}
            </Text>
            <Text style={[styles.cell, styles.material, { color: palette.textPrimary }]}>
              {item.product?.name ?? ''}
            </Text>
            <Text style={[styles.cell, styles.unit, { color: palette.textPrimary }]}>
              {item.measurement_unit?.symbol ?? ''}
            </Text>
            <Text
              style={[styles.cell, styles.quantity, styles.mono, { color: palette.textPrimary }]}
            >
              {formatQuantity(item.quantity)}
            </Text>
          </View>
        ))}

        {items.length === 0 ? (
          <Text style={[styles.emptyRow, { color: palette.textSecondary }]}>
            {t.noMaterialsRecorded}
          </Text>
        ) : (
          <View style={[styles.tableRow, { backgroundColor: palette.background }]}>
            <Text style={[styles.cell, styles.totalLabel, { color: palette.textPrimary }]}>
              {t.totalMaterials}
            </Text>
            {/* Web draws the count in the contrast colour, which hides it on a light row. */}
            <Text
              style={[styles.cell, styles.quantity, styles.mono, { color: palette.textPrimary }]}
            >
              {items.length}
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.extra, { backgroundColor: palette.background }]}>
        <View style={styles.extraBlock}>
          <Text style={[styles.detailLabel, { color: headerColor }]}>{t.subcontractorDetails}</Text>
          <Text style={[styles.body, { color: palette.textPrimary }]}>
            {subcontractor?.name ?? ''}
          </Text>
          {subcontractor?.contact_info ? (
            <Text style={[styles.body, { color: palette.textSecondary }]}>
              {contactText(subcontractor.contact_info)}
            </Text>
          ) : null}
        </View>
        <View style={styles.extraBlock}>
          <Text style={[styles.detailLabel, { color: headerColor }]}>{t.projectInformation}</Text>
          <Text style={[styles.body, { color: palette.textPrimary }]}>{project?.name ?? ''}</Text>
          {project?.description ? (
            <Text style={[styles.body, { color: palette.textSecondary }]}>
              {project.description}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  document: { gap: 16 },
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.medium, fontSize: 24, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center' },
  details: { gap: 12 },
  detail: { gap: 2 },
  detailLabel: { fontFamily: fonts.medium, fontSize: 14 },
  detailValue: { fontSize: 16 },
  divider: { marginVertical: 8 },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 20, textAlign: 'center' },
  table: { borderWidth: 1, borderRadius: 4, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', alignItems: 'flex-start' },
  headCell: { fontFamily: fonts.medium, fontSize: 14, paddingVertical: 12, paddingHorizontal: 6 },
  cell: { fontSize: 14, paddingVertical: 12, paddingHorizontal: 6 },
  serial: { flex: 0.8 },
  material: { flex: 3 },
  unit: { flex: 1.1 },
  quantity: { flex: 1.5, textAlign: 'right' },
  // Web colSpan 3: across S/N, material and unit.
  totalLabel: { flex: 4.9, textAlign: 'center' },
  // Web monospace quantities: digits line up.
  mono: { fontVariant: ['tabular-nums'] },
  emptyRow: { textAlign: 'center', paddingVertical: 32 },
  extra: { borderRadius: 4, padding: 16, gap: 16 },
  extraBlock: { gap: 4 },
  body: { fontSize: 14 },
});
