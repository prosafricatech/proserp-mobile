import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, HelperText, ProgressBar, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import type { UserOutlet } from '../../../../api/modules/pos/counter/types';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  outletStoresOf,
  saleFormKeys,
  type SaleLine,
  type SaleProduct,
  type SaleStoreBalances,
} from './saleFormTypes';

const t = dictionary.pos.forms.counter.quickAdd;

type Props = {
  outlet: UserOutlet | null;
  items: SaleLine[];
  productOptions: SaleProduct[];
  onAdd: (line: SaleLine) => void;
};

// Port of live-repo pos/counter/saleForm/QuickAdd.jsx: type (or scan) a product SKU and
// submit to add one unit at the outlet's selling price, when the outlet's first store has
// stock left after what the cart already holds.
export default function QuickAdd({ outlet, items, productOptions, onAdd }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const [sku, setSku] = useState('');
  const [error, setError] = useState('');
  const [isRetrieving, setIsRetrieving] = useState(false);

  const addItem = async () => {
    const allowedCategoryIds = outlet?.product_category_ids;
    const eligibleProducts =
      allowedCategoryIds && allowedCategoryIds.length > 0
        ? productOptions.filter((product) =>
            allowedCategoryIds.includes(product.product_category_id as number)
          )
        : productOptions;
    const product = eligibleProducts.find((candidate) => candidate.sku === sku);
    if (!product) {
      setError(t.productNotFound);
      return;
    }

    const storeId = outletStoresOf(outlet)[0]?.id;
    const params = {
      productId: product.id,
      storeIds: [storeId],
      costCenterId: outlet?.cost_center?.id,
      sales_outlet_id: outlet?.id,
    };
    setIsRetrieving(true);
    let balances: SaleStoreBalances;
    try {
      balances = await queryClient.fetchQuery({
        queryKey: saleFormKeys.storeBalances(authOrganization?.organization.id, params),
        queryFn: async () => (await productsApi.storeBalances(params)) as SaleStoreBalances,
        staleTime: 0,
      });
    } catch (fetchError) {
      setError(getErrorMessage(fetchError));
      return;
    } finally {
      setIsRetrieving(false);
    }

    // Web reads the first balance row, whatever its cost center.
    const balance = balances.stock_balances?.[0];
    const existingQuantity = items
      .filter((line) => line.product?.id === product.id)
      .reduce((total, line) => total + Number(line.quantity), 0);
    const updatedBalance = Number(balance?.balance) - existingQuantity;

    if (!(updatedBalance > 0)) {
      setError(t.noBalance);
      return;
    }
    if (!balances.selling_price) {
      setError(t.noPrice);
      return;
    }
    // WEB-QUIRK: the line carries no product_id, unit or conversion factor.
    onAdd({
      product,
      quantity: 1,
      rate: balances.selling_price.price as number,
      store_id: storeId,
    });
    setSku('');
  };

  return (
    <View style={styles.container}>
      <Divider />
      <View>
        <TextInput
          mode="outlined"
          dense
          label={t.label}
          value={sku}
          error={!!error}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          // Web submits on Enter; keep the focus for the next scan.
          submitBehavior="submit"
          style={{ backgroundColor: palette.paper }}
          onChangeText={(text) => {
            setSku(text);
            setError('');
          }}
          onSubmitEditing={() => void addItem()}
        />
        {error ? (
          <HelperText type="error" visible>
            {error}
          </HelperText>
        ) : null}
      </View>
      {isRetrieving ? <ProgressBar indeterminate /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
});
