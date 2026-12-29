import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { Movement } from '../../../../../api/modules/humanResources/employeeAuditTrail/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';

const t = dictionary.hr.auditTrail;

const personName = (person?: { first_name: string; last_name: string } | null) =>
  person ? `${person.first_name} ${person.last_name}` : undefined;

// all-movements mixes three movement tables, so ids alone may repeat; key by kind + id.
export const movementKey = (movement: Movement) => {
  const kind =
    movement.from_cost_center_id || movement.to_cost_center_id
      ? 'cost_center'
      : movement.from_manager_id || movement.to_manager_id
        ? 'manager'
        : 'department';
  return `${kind}-${movement.id}`;
};

type Props = {
  movement: Movement;
  showType?: boolean;
};

// Port of live-repo employees/profile/auditTrail/AuditTrailListItem.tsx. Web renders a table
// row (Date | From | To | Reason); a phone shows the same columns stacked in a card.
export default function AuditTrailListItem({ movement, showType = false }: Props) {
  const { palette } = useAppTheme();
  const isCostCenter = !!(movement.from_cost_center_id || movement.to_cost_center_id);
  const isManager = !isCostCenter && !!(movement.from_manager_id || movement.to_manager_id);

  const fromName = isCostCenter
    ? movement.from_cost_center?.name
    : isManager
      ? personName(movement.from_manager)
      : movement.from_department?.name;
  const toName = isCostCenter
    ? movement.to_cost_center?.name
    : isManager
      ? personName(movement.to_manager)
      : movement.to_department?.name;

  const movementType = isCostCenter
    ? t.kinds.costCenter
    : isManager
      ? t.kinds.manager
      : t.kinds.department;
  const movementColor = isCostCenter ? palette.primary : isManager ? palette.success : palette.info;

  const cell = (label: string, value: string, secondary?: boolean) => (
    <View style={styles.cell}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: secondary ? palette.textSecondary : palette.textPrimary }}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <Text style={[styles.date, { color: palette.textPrimary }]}>
            {movement.moved_date ? readableDate(movement.moved_date, false) : '-'}
          </Text>
          {showType ? (
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: movementColor }}
              textStyle={{ color: movementColor }}
            >
              {movementType}
            </Chip>
          ) : null}
        </View>
        <View style={styles.row}>
          {cell(t.headers.from, fromName || '-')}
          {cell(t.headers.to, toName || '-')}
        </View>
        {cell(t.headers.reason, movement.reason || '-', true)}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cell: { flex: 1 },
  date: { fontFamily: fonts.semiBold, fontSize: 15 },
});
