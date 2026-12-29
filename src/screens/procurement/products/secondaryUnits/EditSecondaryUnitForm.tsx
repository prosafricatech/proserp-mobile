import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { Product, SecondaryUnit } from '../../../../api/modules/procurement/products/types';
import FormDialog from '../../../../components/common/FormDialog';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { procurementOptionsKey } from '../../shared/useProcurementOptions';
import { productKeys, useOrganizationId } from '../productsShared';

const t = dictionary.procurement.products.list.secondaryForm;
const secondaryUnits = dictionary.procurement.forms.products.secondaryUnits;

const schema = yup.object({
  conversion_factor: yup
    .number()
    .required(secondaryUnits.errors.validation.conversionFactor)
    .typeError(secondaryUnits.errors.validation.conversionFactor),
});

type FormValues = { conversion_factor: string };

// Web parses the typed text with sanitizedNumber() (commas dropped, then parseFloat); keeping
// the digits and the first decimal point gives the same number.
const sanitizeNumber = (text: string) => {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const [whole, ...rest] = cleaned.split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
};

type Props = {
  product: Product;
  unit: SecondaryUnit;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo productsListItem/secondaryUnits/EditSecondaryUnitForm.jsx: change the
// conversion factor of one secondary unit.
export default function EditSecondaryUnitForm({ product, unit, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: { conversion_factor: String(unit.conversion_factor ?? '') },
  });

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      productsApi.updateSecondaryUnit({
        id: product.id,
        measurement_unit_id: unit.id,
        conversion_factor: Number(values.conversion_factor),
      }),
    onSuccess: () => {
      onClose();
      onNotice(t.messages.updateSuccess);
      void queryClient.invalidateQueries({
        queryKey: productKeys.secondaryUnits(organizationId, product.id),
      });
      void queryClient.invalidateQueries({
        queryKey: procurementOptionsKey(organizationId, 'products'),
      });
    },
    onError: (error) =>
      setErrorMessage(getErrorMessage(error, secondaryUnits.messages.updateFailed)),
  });

  return (
    <FormDialog
      title={format(t.pageTitle, { unitName: unit.name })}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <Text style={[styles.label, { color: palette.textSecondary }]}>{t.labels.unitName}</Text>
      <TextInput
        mode="outlined"
        value={unit.name}
        editable={false}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        textColor={palette.textPrimary}
        style={[styles.readOnly, { backgroundColor: palette.background }]}
      />

      <Controller
        control={control}
        name="conversion_factor"
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.labels.conversionFactor}
            </Text>
            <TextInput
              mode="outlined"
              keyboardType="decimal-pad"
              accessibilityLabel={t.labels.conversionFactor}
              value={value}
              error={!!error}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              activeOutlineColor={palette.primary}
              textColor={palette.textPrimary}
              style={{ backgroundColor: palette.paper }}
              onBlur={onBlur}
              onChangeText={(text) => onChange(sanitizeNumber(text))}
            />
            <HelperText type="error" visible={!!error}>
              {error?.message}
            </HelperText>
          </>
        )}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  readOnly: { marginBottom: 12 },
});
