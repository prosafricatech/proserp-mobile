import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { useAuth } from '../../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { commaNumber } from '../../rfqShared';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;

export type PurchaseOrderErrorKey =
  | 'order_date'
  | 'currency_id'
  | 'cost_centers'
  | 'exchange_rate'
  | 'credit_ledger_id'
  | 'store_id'
  | 'stakeholder_ledger_id';

type Props = {
  orderDate: string | null;
  onOrderDateChange: (value: string | null) => void;
  // Web keeps the first order date in a never-updated state and uses it as the minimum
  // "Date Required".
  initialOrderDate: string;
  supplierName: string;
  reference: string;
  onReferenceChange: (value: string) => void;
  dateRequired: string | null;
  onDateRequiredChange: (value: string | null) => void;
  currencyText: string;
  currencyId: number;
  exchangeRate: number;
  costCenters: CostCenterOption[];
  onCostCentersChange: (value: CostCenterOption[]) => void;
  errors: Partial<Record<PurchaseOrderErrorKey, string>>;
};

// CostCenterSelector allowSameType={false}: keep only the first cost center of each type.
const oneOfEachType = (costCenters: CostCenterOption[]) =>
  costCenters.filter(
    (item, index, list) => list.findIndex((other) => other.type === item.type) === index
  );

// Port of live-repo procurement/rfqs/detail/purchases/RFQPurchaseOrderTopInformation.tsx.
export default function RFQPurchaseOrderTopInformation({
  orderDate,
  onOrderDateChange,
  initialOrderDate,
  supplierName,
  reference,
  onReferenceChange,
  dateRequired,
  onDateRequiredChange,
  currencyText,
  currencyId,
  exchangeRate,
  costCenters,
  onCostCentersChange,
  errors,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();

  return (
    <View style={styles.container}>
      <DateTimeInput
        label={t.purchaseOrder.top.orderDate}
        value={orderDate}
        minDate={authOrganization?.organization.recording_start_date ?? null}
        maxDate={dayjs().add(10, 'year').endOf('year').toISOString()}
        onChange={onOrderDateChange}
        error={errors.order_date}
      />

      {/* The supplier comes from the awarded quotes, so it is shown, not chosen. */}
      <View>
        <View style={styles.supplier}>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {t.purchaseOrder.top.supplier}
          </Text>
          <Chip>{supplierName || t.purchaseOrder.top.notAvailable}</Chip>
        </View>
        {errors.stakeholder_ledger_id ? (
          <HelperText type="error" visible>
            {errors.stakeholder_ledger_id}
          </HelperText>
        ) : null}
      </View>

      <TextInput
        mode="outlined"
        label={t.common.reference}
        value={reference}
        onChangeText={onReferenceChange}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />

      <DateTimeInput
        label={t.purchaseOrder.top.dateRequired}
        value={dateRequired}
        minDate={initialOrderDate}
        onChange={onDateRequiredChange}
      />

      <View>
        <TextInput
          mode="outlined"
          label={extra.fields.currency}
          value={currencyText}
          editable={false}
          disabled
          error={!!errors.currency_id}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          style={{ backgroundColor: palette.paper }}
        />
        {errors.currency_id ? (
          <HelperText type="error" visible>
            {errors.currency_id}
          </HelperText>
        ) : null}
      </View>

      {currencyId > 1 ? (
        <View>
          <TextInput
            mode="outlined"
            label={t.response.exchangeRate}
            value={commaNumber(exchangeRate)}
            editable={false}
            disabled
            error={!!errors.exchange_rate}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
          />
          {errors.exchange_rate ? (
            <HelperText type="error" visible>
              {errors.exchange_rate}
            </HelperText>
          ) : null}
        </View>
      ) : null}

      <View>
        <CostCenterMultiSelect
          label={extra.fields.costCenter}
          value={costCenters}
          onChange={(next) => onCostCentersChange(oneOfEachType(next))}
        />
        {errors.cost_centers ? (
          <HelperText type="error" visible>
            {errors.cost_centers}
          </HelperText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  supplier: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  outline: { borderRadius: 10 },
});
