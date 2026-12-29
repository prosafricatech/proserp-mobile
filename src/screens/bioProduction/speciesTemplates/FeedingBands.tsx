// The feeding table of live-repo bioProduction/speciesTemplates/SpeciesTemplateForm.tsx (the
// feeding bands part): for animals from one weight up to another (in the template's unit), the
// feeding rate at the band's start and end (% of body weight a day) and the feeds used, offered
// from the Inventory products in the categories the farms use for inputs. SpeciesTemplateForm
// leaves out bands missing a weight or the start rate when saving.

import React from 'react';
import { Controller, useFieldArray, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import {
  productOptionLabel,
  useProductOptions,
} from '../../procurement/shared/useProcurementOptions';
import BioMultiSelect from '../shared/BioMultiSelect';
import type { BioOption } from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';
import { FormNumber } from '../shared/NumberField';
import { animalText } from '../shared/animalText';
import { useAllFarmInputCategories } from '../shared/useFarmCategories';
import { withUnit, type WeightUnit } from '../shared/weightUnit';
import { emptyBand, type TemplateFormValues } from './speciesTemplateFormValues';

const text = dictionary.bioProduction.speciesTemplates;

type Props = {
  control: Control<TemplateFormValues>;
  weightUnit: WeightUnit;
  /** What the species is counted as, for the heading and its help. */
  countLabel: string;
  /** The names of the feeds the template was saved with, for a feed no longer offered. */
  savedFeedNames: Map<number, string>;
};

export default function FeedingBands({ control, weightUnit, countLabel, savedFeedNames }: Props) {
  const { palette } = useAppTheme();
  const { fields, append, remove } = useFieldArray({ control, name: 'feeding_bands' });

  // ---- Choices: Inventory products, kept to the farms' input categories (null: any) ----
  const inputCategories = useAllFarmInputCategories();
  const productsQuery = useProductOptions();
  const products = productsQuery.data ?? [];
  const feedChoices = products.filter(
    (product) =>
      product.type === 'Inventory' &&
      (!inputCategories?.length ||
        (product.product_category_id != null &&
          inputCategories.includes(product.product_category_id)))
  );

  /** The feeds to offer, keeping a band's chosen feed that the filters leave out (as web shows it). */
  const feedOptions = (chosen: number[]): BioOption[] => {
    const options: BioOption[] = feedChoices.map((product) => ({
      value: product.id,
      label: productOptionLabel(product),
    }));
    chosen.forEach((id) => {
      if (options.some((option) => option.value === id)) return;
      const product = products.find((item) => item.id === id);
      options.push({
        value: id,
        label: product ? productOptionLabel(product) : (savedFeedNames.get(id) ?? String(id)),
      });
    });
    return options;
  };

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={[styles.heading, { color: palette.textPrimary }]}>
          {animalText(text.labels.feedingBands, countLabel)}
        </Text>
        <InfoHint text={animalText(text.help.feedingBands, countLabel)} />
      </View>

      {fields.map((field, index) => (
        <View key={field.id} style={[styles.band, { borderColor: palette.divider }]}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <FormNumber
                control={control}
                name={`feeding_bands.${index}.from_weight_g`}
                label={withUnit(text.labels.bandFrom, weightUnit)}
              />
            </View>
            <View style={styles.flex}>
              <FormNumber
                control={control}
                name={`feeding_bands.${index}.to_weight_g`}
                label={withUnit(text.labels.bandTo, weightUnit)}
              />
            </View>
            <IconButton
              icon="delete-outline"
              style={styles.remove}
              accessibilityLabel={text.buttons.removeBand}
              onPress={() => remove(index)}
            />
          </View>
          <View style={styles.pair}>
            <View style={styles.flex}>
              <FormNumber
                control={control}
                name={`feeding_bands.${index}.rate_start_pct`}
                label={text.labels.rateStart}
              />
            </View>
            <View style={styles.flex}>
              <FormNumber
                control={control}
                name={`feeding_bands.${index}.rate_end_pct`}
                label={text.labels.rateEnd}
              />
            </View>
          </View>
          <Controller
            control={control}
            name={`feeding_bands.${index}.feed_products`}
            render={({ field: feedField }) => {
              const chosen = (feedField.value ?? []).map((feed) => feed.product_id);

              return (
                <BioMultiSelect
                  label={text.labels.feedProducts}
                  loading={productsQuery.isLoading}
                  options={feedOptions(chosen)}
                  value={chosen}
                  // WEB-QUIRK: any change lists the band's feeds again without a share (web's form
                  // has no share box), so shares saved before are dropped with it.
                  onChange={(ids) =>
                    feedField.onChange(
                      ids.map((id) => ({ product_id: Number(id), share_pct: null }))
                    )
                  }
                />
              );
            }}
          />
        </View>
      ))}

      <Button icon="plus" compact style={styles.add} onPress={() => append(emptyBand())}>
        {text.buttons.addBand}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { flexShrink: 1, fontFamily: fonts.semiBold, fontSize: 16 },
  band: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  // Lines the remove button up with the boxes under their labels.
  remove: { margin: 0, width: 44, height: 44, marginTop: 22 },
  add: { alignSelf: 'flex-start' },
});
