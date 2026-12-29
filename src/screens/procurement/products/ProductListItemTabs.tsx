import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Portal, SegmentedButtons, Snackbar } from 'react-native-paper';
import type { Product } from '../../../api/modules/procurement/products/types';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProductGallery from './gallery/ProductGallery';
import SecondaryUnitForm from './secondaryUnits/SecondaryUnitForm';
import SecondaryUnits from './secondaryUnits/SecondaryUnits';

const t = dictionary.procurement.products.list.secondaryForm.labels;
const extra = dictionary.procurementExtra.products;

type Tab = 'secondaryUnits' | 'pictures';

// Port of live-repo products/productsListItem/ProductListItemTabs.jsx: Secondary Unit and
// Pictures tabs of an Inventory product.
export default function ProductListItemTabs({ product }: { product: Product }) {
  const { checkOrganizationPermission } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('secondaryUnits');
  const [secondaryUnitFormOpen, setSecondaryUnitFormOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const canCreateOrEdit = checkOrganizationPermission([
    PERMISSIONS.PRODUCTS_CREATE,
    PERMISSIONS.PRODUCTS_EDIT,
  ]);

  return (
    <View style={styles.wrap}>
      <SegmentedButtons
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as Tab)}
        buttons={[
          { value: 'secondaryUnits', label: t.secondaryTitle },
          { value: 'pictures', label: extra.tabs.pictures },
        ]}
      />

      {activeTab === 'secondaryUnits' ? (
        <View>
          {canCreateOrEdit ? (
            <View style={styles.addRow}>
              <IconButton
                icon="plus"
                mode="outlined"
                accessibilityLabel={t.newCreateLabel}
                onPress={() => setSecondaryUnitFormOpen(true)}
              />
            </View>
          ) : null}
          <SecondaryUnits product={product} />
        </View>
      ) : (
        <ProductGallery product={product} />
      )}

      {canCreateOrEdit && secondaryUnitFormOpen ? (
        <SecondaryUnitForm
          product={product}
          onClose={() => setSecondaryUnitFormOpen(false)}
          onNotice={setNotice}
        />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginTop: 4 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end' },
});
