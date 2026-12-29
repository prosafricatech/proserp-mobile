import { yupResolver } from '@hookform/resolvers/yup';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import type { RequisitionVendor } from '../../../../api/modules/processApproval/requisitions/services';
import SelectField from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useStakeholderOptionsQuery } from '../../../masters/stakeholders/stakeholderQueries';

const t = dictionary.processApproval.form;

type Values = { stakeholder_id: string; remarks: string };

function VendorForm({
  vendors,
  index = -1,
  stakeholders,
  onSave,
  onClose,
}: {
  vendors: RequisitionVendor[];
  index?: number;
  stakeholders: { id: number; name: string }[];
  onSave: (vendor: RequisitionVendor) => void;
  onClose?: () => void;
}) {
  const vendor = index > -1 ? vendors[index] : undefined;
  const schema = yup.object({
    stakeholder_id: yup
      .string()
      .required(t.productVendor.validation.stakeholder)
      .test('unique-stakeholder', t.productVendor.validation.vendorExists, (value) =>
        vendors.every(
          (existing, existingIndex) =>
            existingIndex === index || String(existing.stakeholder_id) !== value
        )
      ),
    remarks: yup.string().default(''),
  });
  const { control, handleSubmit, reset } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      stakeholder_id: vendor ? String(vendor.stakeholder_id) : '',
      remarks: vendor?.remarks ?? '',
    },
  });

  return (
    <View style={styles.form}>
      <SelectField
        control={control}
        name="stakeholder_id"
        label={t.productVendor.vendor}
        icon="account-tie-outline"
        options={stakeholders.map((stakeholder) => ({
          value: String(stakeholder.id),
          label: stakeholder.name,
        }))}
      />
      <TextField
        control={control}
        name="remarks"
        label={t.common.remarks}
        icon="text"
        multiline
        numberOfLines={2}
      />
      <View style={styles.actions}>
        {onClose ? <Button onPress={onClose}>{t.ledgerItem.closeEdit}</Button> : null}
        <Button
          mode="contained-tonal"
          icon={vendor ? 'check' : 'plus'}
          onPress={() =>
            void handleSubmit((values) => {
              const id = Number(values.stakeholder_id);
              onSave({
                ...vendor,
                stakeholder_id: id,
                stakeholder: stakeholders.find((stakeholder) => stakeholder.id === id),
                remarks: values.remarks,
              });
              if (!vendor) reset({ stakeholder_id: '', remarks: '' });
            })()
          }
        >
          {vendor ? t.common.done : t.common.add}
        </Button>
      </View>
    </View>
  );
}

type Props = {
  vendors: RequisitionVendor[];
  onChange: (vendors: RequisitionVendor[]) => void;
};

// Port of live-repo productVendor/ProductVendor.tsx + ProductVendorRow.tsx: the vendors
// proposed for one purchase line (each supplier once).
export default function ProductVendors({ vendors, onChange }: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState<number | null>(null);

  const stakeholdersQuery = useStakeholderOptionsQuery('all');
  const stakeholders = (stakeholdersQuery.data ?? []).map((stakeholder) => ({
    id: Number(stakeholder.id),
    name: stakeholder.name,
  }));

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.heading, { color: palette.textPrimary }]}>{t.extra.vendors}</Text>
      {vendors.map((vendor, index) =>
        editing === index ? (
          <VendorForm
            key={`${vendor.stakeholder_id}-edit`}
            vendors={vendors}
            index={index}
            stakeholders={stakeholders}
            onClose={() => setEditing(null)}
            onSave={(updated) => {
              onChange(vendors.map((current, i) => (i === index ? updated : current)));
              setEditing(null);
            }}
          />
        ) : (
          <View key={vendor.stakeholder_id} style={[styles.row, { borderColor: palette.divider }]}>
            <View style={styles.grow}>
              <Text style={{ color: palette.textPrimary }}>
                {vendor.stakeholder?.name ??
                  stakeholders.find((stakeholder) => stakeholder.id === vendor.stakeholder_id)
                    ?.name}
              </Text>
              {vendor.remarks ? (
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {vendor.remarks}
                </Text>
              ) : null}
            </View>
            <IconButton
              icon="pencil-outline"
              size={18}
              accessibilityLabel={t.extra.edit}
              onPress={() => setEditing(index)}
            />
            <IconButton
              icon="close"
              size={18}
              iconColor={palette.error}
              accessibilityLabel={t.extra.remove}
              onPress={() => onChange(vendors.filter((_, i) => i !== index))}
            />
          </View>
        )
      )}
      <Text style={[styles.subheading, { color: palette.textSecondary }]}>
        {t.productVendor.addVendor}
      </Text>
      <VendorForm
        vendors={vendors}
        stakeholders={stakeholders}
        onSave={(vendor) => onChange([...vendors, vendor])}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6, marginTop: 8 },
  heading: { fontFamily: fonts.semiBold },
  subheading: { fontFamily: fonts.semiBold, fontSize: 13, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 4 },
  grow: { flex: 1 },
  form: { gap: 2 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
