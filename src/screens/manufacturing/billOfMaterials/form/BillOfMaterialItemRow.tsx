// Port of live-repo production/boms/form/BillOfMaterialItemRow.jsx: one input product of the BOM
// as a collapsible card. Its header shows the product and its quantity, with Edit (the item form
// in place) and Remove; opened, the card lists the item's alternative input products, under the
// form that adds one (alternatives/AlternativesForm.jsx, see BomLineForm).
//
// Like web's accordion, the alternatives stay mounted once the card has been opened, so a typed
// alternative survives closing the card. The handle below lets the BOM form's "Add and Submit"
// apply this row's open forms; it opens the card when an alternative there has errors.
// Deviation: the alternatives are kept on their item (web keeps a copy per row position), so the
// card shows exactly what is saved.

import React, { useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import AlternativesRow from './AlternativesRow';
import BomLineForm from './BomLineForm';
import {
  lineUnitSymbol,
  newLineKey,
  type BomLineValues,
  type BomProducts,
  type ItemLine,
  type ItemRowHandle,
  type LineFormHandle,
} from './bomFormLines';

const t = dictionary.manufacturing.boms;
const tips = dictionary.tooltips;

type Props = {
  item: ItemLine;
  products: BomProducts;
  /** The BOM's check of this item, or the server's message for it. */
  error?: string;
  /** The server's message for each alternative, by position. */
  alternativeErrors?: (string | undefined)[];
  /** Changes this item in the BOM's list (web setItems). */
  onChange: (update: (item: ItemLine) => ItemLine) => void;
  onRemove: () => void;
  onNotice: (message: string) => void;
  ref?: React.Ref<ItemRowHandle>;
};

export default function BillOfMaterialItemRow({
  item,
  products,
  error,
  alternativeErrors,
  onChange,
  onRemove,
  onNotice,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  // The alternatives are mounted the first time the card opens, then kept.
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState(false);

  // ---------- Lines ----------
  // Web's edited item is the form's line (formItem); the row keeps its key and alternatives.
  // (The item form never empties a quantity to null: web sets 0.)
  const replaceItem = (values: BomLineValues) =>
    onChange((current) => ({
      ...values,
      quantity: values.quantity ?? undefined,
      key: current.key,
      alternatives: current.alternatives,
    }));

  const addAlternative = (values: BomLineValues) =>
    onChange((current) => ({
      ...current,
      alternatives: [...current.alternatives, { ...values, key: newLineKey() }],
    }));

  const replaceAlternative = (key: string, values: BomLineValues) =>
    onChange((current) => ({
      ...current,
      alternatives: current.alternatives.map((alternative) =>
        alternative.key === key ? { ...values, key } : alternative
      ),
    }));

  const removeAlternative = (key: string) =>
    onChange((current) => ({
      ...current,
      alternatives: current.alternatives.filter((alternative) => alternative.key !== key),
    }));

  // ---------- Open line forms ("Add and Submit") ----------
  // By 'edit', 'alternative' (the add form) and 'alternative-{key}' (an alternative being edited).
  const lineForms = useRef(new Map<string, LineFormHandle>());
  const trackForm = (formKey: string, handle: LineFormHandle | null) => {
    if (handle) lineForms.current.set(formKey, handle);
    else lineForms.current.delete(formKey);
  };

  useImperativeHandle(ref, () => ({
    hasUnaddedLine: () => [...lineForms.current.values()].some((form) => form.isDirty()),
    applyUnaddedLines: async () => {
      const order = [
        'edit',
        'alternative',
        ...item.alternatives.map((alternative) => `alternative-${alternative.key}`),
      ];
      for (const formKey of order) {
        const form = lineForms.current.get(formKey);
        if (!form?.isDirty()) continue;
        // One after another: each applies to the item the previous one left.
        if (!(await form.submit())) {
          // Show the alternative's errors.
          if (formKey !== 'edit') setExpanded(true);
          return false;
        }
      }
      return true;
    },
  }));

  const toggle = () => {
    setExpanded((value) => !value);
    setOpened(true);
  };

  // ---------- Render ----------
  const name = item.product?.name ?? '';
  const quantity =
    `${item.quantity != null ? item.quantity.toLocaleString('en-US') : ''} ${lineUnitSymbol(item)}`.trim();

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {editing ? (
        <View style={styles.editForm}>
          <BomLineForm
            kind="item"
            line={item}
            products={products}
            onSave={(values) => {
              replaceItem(values);
              setEditing(false);
            }}
            onClose={() => setEditing(false)}
            onNotice={onNotice}
            ref={(handle) => trackForm('edit', handle)}
          />
        </View>
      ) : (
        <View style={styles.summary}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${tips.product}: ${name}, ${tips.quantity}: ${quantity}`}
            accessibilityHint={t.titles.alternativeInputProducts}
            accessibilityState={{ expanded }}
            onPress={toggle}
            style={styles.toggle}
          >
            <View
              style={[
                styles.expandIcon,
                { borderColor: expanded ? palette.primary : palette.divider },
              ]}
            >
              <Icon
                source={expanded ? 'minus' : 'plus'}
                size={20}
                color={expanded ? palette.primary : palette.textSecondary}
              />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.name, { color: palette.textPrimary }]}>{name}</Text>
              <Text style={{ color: palette.textSecondary }}>{quantity}</Text>
            </View>
          </Pressable>
          <IconButton
            icon="pencil-outline"
            accessibilityLabel={tips.editItem}
            onPress={() => setEditing(true)}
            style={styles.iconButton}
          />
          <IconButton
            icon="close-box"
            iconColor={palette.error}
            accessibilityLabel={tips.removeItem}
            onPress={onRemove}
            style={styles.iconButton}
          />
        </View>
      )}

      {error ? (
        <Text variant="bodySmall" style={[styles.error, { color: palette.error }]}>
          {error}
        </Text>
      ) : null}

      {opened ? (
        <View style={[styles.details, expanded ? null : styles.hidden]}>
          <Text variant="titleSmall" style={[styles.heading, { color: palette.textPrimary }]}>
            {t.titles.alternativeInputProducts}
          </Text>
          <BomLineForm
            kind="alternative"
            products={products}
            onSave={addAlternative}
            onNotice={onNotice}
            ref={(handle) => trackForm('alternative', handle)}
          />
          {item.alternatives.map((alternative, position) => (
            <AlternativesRow
              key={alternative.key}
              alternative={alternative}
              position={position}
              products={products}
              error={alternativeErrors?.[position]}
              onReplace={(values) => replaceAlternative(alternative.key, values)}
              onRemove={() => removeAlternative(alternative.key)}
              onNotice={onNotice}
              formRef={(handle) => trackForm(`alternative-${alternative.key}`, handle)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderTopWidth: 2, borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  toggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  expandIcon: {
    borderWidth: 1,
    borderRadius: 4,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold },
  iconButton: { margin: 0, width: 44, height: 44 },
  editForm: { padding: 8 },
  error: { paddingHorizontal: 12, paddingBottom: 8 },
  details: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  heading: { fontFamily: fonts.semiBold, marginTop: 4 },
  hidden: { display: 'none' },
});
