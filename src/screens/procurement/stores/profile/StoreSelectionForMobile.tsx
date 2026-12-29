import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text, TextInput } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import Notice from '../shared/Notice';
import StoreForm from '../StoreForm';
import { useStoreProfile } from './StoreProfileProvider';
import SubStoreTree from './SubStoreTree';

const t = dictionary.procurement.forms.stores.selectionMobile;

// Port of live-repo stores/[store_id]/StoreSelectionForMobile.jsx: pick the (sub-)store the
// tabs work on, and add a sub-store. The picker opens the sub-store tree of
// StoreProfileSidebar (which web shows beside the tabs on large screens).
export default function StoreSelectionForMobile() {
  const { palette } = useAppTheme();
  const {
    activeStore,
    storeArrays: { selectOptions },
  } = useStoreProfile();
  const [treeOpen, setTreeOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>
        {t.labels.subStoreSelect}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.labels.subStoreSelect}
        onPress={() => setTreeOpen(true)}
      >
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            dense
            value={activeStore?.name ?? ''}
            editable={false}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            right={<TextInput.Icon icon="file-tree-outline" color={palette.textSecondary} />}
          />
        </View>
      </Pressable>
      <View style={styles.actions}>
        <Button
          mode="outlined"
          compact
          icon="plus"
          accessibilityLabel={dictionary.tooltips.addSubStore}
          onPress={() => setFormOpen(true)}
        >
          {t.buttons.subStore}
        </Button>
      </View>

      {treeOpen ? <SubStoreTree onClose={() => setTreeOpen(false)} /> : null}
      {formOpen ? (
        <StoreForm
          parentOptions={selectOptions}
          onClose={() => setFormOpen(false)}
          onSaved={setNotice}
        />
      ) : null}
      <Notice message={notice} onDismiss={() => setNotice('')} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  outline: { borderRadius: 10 },
  actions: { flexDirection: 'row' },
});
