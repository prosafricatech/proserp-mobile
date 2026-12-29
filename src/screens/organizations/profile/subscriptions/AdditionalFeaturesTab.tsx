// Port of live-repo organizations/profile/subscriptions/tabs/AdditionalFeatures.tsx: the
// additional features of the selected modules, each with a checkbox, a quantity, a monthly rate
// (editable for ProsControl subscription managers) and its amount, then their monthly cost.
// Web reads the form's state through SubscriptionFormContext; the form is in a Portal here, so it
// passes the same values as props.

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';
import type { ModuleAdditionalFeatureOption } from '../../../../api/modules/organizations/subscriptions/services';
import InlineAlert from '../../../../components/common/InlineAlert';
import NumberInput from '../../../../components/form/NumberInput';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  featureRows,
  formatNumber,
  type FeatureValues,
  type SelectedFeature,
  type SelectedModule,
} from './subscriptionFormMath';

const t = dictionary.organizationProfile.subscriptions.form;

type Props = {
  modulesSelected: SelectedModule[];
  additionalFeaturesSelected: SelectedFeature[];
  additionalFeatureValues: FeatureValues;
  totalAdditionalFeaturesMonthlyCost: number;
  userIsProsAfrican: boolean;
  onToggle: (
    feature: ModuleAdditionalFeatureOption,
    values: { quantity: number; rate: number }
  ) => void;
  onFeatureChange: (featureId: number, quantity: unknown, rate: unknown) => void;
};

export default function AdditionalFeaturesTab({
  modulesSelected,
  additionalFeaturesSelected,
  additionalFeatureValues,
  totalAdditionalFeaturesMonthlyCost,
  userIsProsAfrican,
  onToggle,
  onFeatureChange,
}: Props) {
  const { palette } = useAppTheme();

  // Web builds this list once, when the tab opens (the modules cannot change while it is open).
  const [additionalFeatures] = useState(() =>
    featureRows(modulesSelected, additionalFeaturesSelected)
  );

  if (additionalFeatures.length === 0) {
    return <InlineAlert severity="info">{t.labels.additionalFeatureInfoMessage}</InlineAlert>;
  }

  return (
    <View>
      {additionalFeatures.map((feature) => {
        const isSelected = additionalFeaturesSelected.some((present) => present.id === feature.id);
        const current = additionalFeatureValues[feature.id] || {
          quantity: feature.quantity,
          rate: feature.rate,
        };
        const amount = (current.quantity || 0) * (current.rate || 0);

        return (
          <View key={feature.id} style={[styles.row, { borderColor: palette.divider }]}>
            <Pressable
              onPress={() => onToggle(feature, current)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={feature.name}
              style={styles.check}
            >
              <View pointerEvents="none">
                <Checkbox.Android status={isSelected ? 'checked' : 'unchecked'} />
              </View>
              <Text style={styles.flex}>{feature.name}</Text>
            </Pressable>

            <View style={styles.fields}>
              <NumberInput
                label={t.labels.additionalFeatureQuantity}
                value={current.quantity}
                suffix={feature.unit?.symbol || undefined}
                onChange={(quantity) => onFeatureChange(feature.id, quantity, current.rate)}
              />
              {userIsProsAfrican ? (
                <NumberInput
                  label={t.labels.additionalFeatureRate}
                  value={current.rate}
                  onChange={(rate) => onFeatureChange(feature.id, current.quantity, rate)}
                />
              ) : (
                <Text
                  style={styles.amount}
                  accessibilityLabel={`${t.helpTexts.additionalFeatureRate} ${formatNumber(current.rate)}`}
                >
                  {formatNumber(current.rate)}
                </Text>
              )}
            </View>

            <Text
              style={styles.amount}
              accessibilityLabel={`${t.helpTexts.additionalFeatureAmount} ${formatNumber(amount)}`}
            >
              {formatNumber(amount)}
            </Text>
          </View>
        );
      })}

      <View style={styles.total}>
        <Text variant="titleSmall" style={styles.flex}>
          {`${t.labels.additionalFeatureMonthlyCostLabel}:`}
        </Text>
        <Text variant="titleSmall">{formatNumber(totalAdditionalFeaturesMonthlyCost)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, paddingVertical: 6, gap: 6 },
  check: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  flex: { flex: 1 },
  fields: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount: { textAlign: 'right', alignSelf: 'flex-end', minWidth: 80 },
  total: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
});
