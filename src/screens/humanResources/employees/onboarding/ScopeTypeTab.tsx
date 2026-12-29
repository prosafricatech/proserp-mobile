import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, HelperText, RadioButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const common = dictionary.hr.employees.common;

export type ScopeTypeRow = { id: number; name: string; scope: string; scope_lable: string };

type FormValues = { id: number | null; name: string; scope: string; scope_lable: string };

type Props = {
  typeLabel: string;
  typeRequired: string;
  scopeRequired: string;
  types: { id: number; name: string }[];
  loading: boolean;
  onAdd: (row: ScopeTypeRow) => void;
};

// Shared body of web DeductionsTab and ContributionsTab: pick a type and a scope
// (all / active contracts), then add the row to the onboarding settings.
export default function ScopeTypeTab({
  typeLabel,
  typeRequired,
  scopeRequired,
  types,
  loading,
  onAdd,
}: Props) {
  const { palette } = useAppTheme();

  const schema = yup.object({
    id: yup.number().required(typeRequired).typeError(typeRequired),
    name: yup.string(),
    scope: yup.string().required(scopeRequired),
    scope_lable: yup.string(),
  });

  const { control, handleSubmit, reset, setValue } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { id: null, name: '', scope: '', scope_lable: '' },
  });

  const submit = (values: FormValues) => {
    onAdd(values as ScopeTypeRow);
    reset();
  };

  return (
    <View style={styles.wrap}>
      {loading ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <Controller
          control={control}
          name="id"
          render={({ field, fieldState }) => (
            <SelectInput
              label={typeLabel}
              options={types.map((type) => ({ value: String(type.id), label: type.name || '' }))}
              value={field.value ? String(field.value) : ''}
              error={fieldState.error?.message}
              onChange={(option) => {
                const type = types.find((item) => String(item.id) === option.value);
                field.onChange(type ? type.id : null);
                if (type) setValue('name', type.name);
              }}
            />
          )}
        />
      )}

      <Controller
        control={control}
        name="scope"
        render={({ field, fieldState }) => (
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{common.scope}</Text>
            <RadioButton.Group
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                setValue(
                  'scope_lable',
                  value === 'all' ? common.scopeAll : common.scopeActiveContracts
                );
              }}
            >
              <View style={styles.radios}>
                <RadioButton.Item label={common.scopeAll} value="all" position="leading" />
                <RadioButton.Item
                  label={common.scopeActiveContracts}
                  value="active_contracts"
                  position="leading"
                />
              </View>
            </RadioButton.Group>
            <HelperText type="error" visible={!!fieldState.error}>
              {fieldState.error?.message}
            </HelperText>
          </View>
        )}
      />

      <Button
        mode="contained"
        icon="plus"
        style={styles.add}
        onPress={() => void handleSubmit(submit)()}
      >
        {common.add}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  loading: { marginVertical: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 12 },
  radios: { flexDirection: 'row', flexWrap: 'wrap' },
  add: { alignSelf: 'flex-start' },
});
