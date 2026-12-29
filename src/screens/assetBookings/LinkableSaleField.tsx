// Port of the linkable-sales Autocomplete live-repo repeats in assetBookings/
// AssetBookingFormDialogContent.tsx and AssetBookingDetailDialog.tsx: the sales a booking may be
// linked to, labelled "sale no — date — amount" with ⚠️ before a sale that does not include the
// asset's billing item, and web's warning once such a sale is picked. Web's Autocomplete becomes
// PickerField; its "no options" text shows under the field while there is nothing to pick.

import dayjs from 'dayjs';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { LinkableSale } from '../../api/modules/assetBookings/types';
import InlineAlert from '../../components/common/InlineAlert';
import PickerField from '../../components/form/pickers/PickerField';
import { dictionary } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';

const t = dictionary.assetBookings.bookings;

/** Web getOptionLabel: `${saleNo} — ${DD MMM YYYY} — ${amount.toLocaleString()}`. */
const saleLabel = (sale: LinkableSale) =>
  `${sale.saleNo} — ${dayjs(sale.transaction_date).format('DD MMM YYYY')} — ${Number(
    sale.amount
  ).toLocaleString('en-US')}`;

type Props = {
  label: string;
  sales: LinkableSale[];
  loading: boolean;
  value: LinkableSale | null;
  /** The whole sale, or null when cleared. */
  onChange: (sale: LinkableSale | null) => void;
  /** Web noOptionsText (pick a customer first, or no sales for this customer). */
  emptyText: string;
  error?: string;
  disabled?: boolean;
};

export default function LinkableSaleField({
  label,
  sales,
  loading,
  value,
  onChange,
  emptyText,
  error,
  disabled = false,
}: Props) {
  const { palette } = useAppTheme();

  // Web renderOption: the ⚠️ marks a sale without the asset's billing item in the list only.
  const options = useMemo(
    () =>
      sales.map((sale) => ({
        key: String(sale.id),
        label: `${sale.has_billing_product === false ? '⚠️ ' : ''}${saleLabel(sale)}`,
      })),
    [sales]
  );

  return (
    <View style={styles.field}>
      <PickerField
        label={label}
        options={options}
        selectedKey={value ? String(value.id) : null}
        selectedLabel={value ? saleLabel(value) : undefined}
        onSelect={(key) =>
          onChange(key === null ? null : (sales.find((sale) => String(sale.id) === key) ?? null))
        }
        loading={loading}
        disabled={disabled}
        error={error}
      />

      {!loading && !error && sales.length === 0 ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {emptyText}
        </Text>
      ) : null}

      {value?.has_billing_product === false ? (
        <InlineAlert severity="warning">{t.form.help.saleMissingBillingProduct}</InlineAlert>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
});
