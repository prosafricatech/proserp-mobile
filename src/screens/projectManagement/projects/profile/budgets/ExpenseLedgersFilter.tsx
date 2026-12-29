import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Chip,
  Icon,
  List,
  Modal,
  Portal,
  ProgressBar,
  Searchbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LedgerOption } from '../../../../../api/modules/accounts/ledgers/services';
import {
  ledgerLabel,
  ledgerSelectOption,
  useLedgerSelectOptions,
} from '../../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.accountsExtra.budgets;

const EXPENSE_LEDGERS = { allowedGroups: ['Expenses'] };

type Props = {
  label: string;
  value: LedgerOption[];
  onChange: (ledgers: LedgerOption[]) => void;
};

// Web <LedgerSelect multiple allowedGroups={['Expenses']} /> in BudgetsAccordionDetails: pick any
// number of expense ledgers. Mobile's LedgerSelect is single-select, so this builds the multiple
// mode on useLedgerSelectOptions: the chosen ledgers as chips, and a searchable full-screen list.
export default function ExpenseLedgersFilter({ label, value, onChange }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { ledgers, isLoading } = useLedgerSelectOptions(EXPENSE_LEDGERS);

  const options = useMemo(
    () => ledgers.map((ledger) => ({ ledger, option: ledgerSelectOption(ledger) })),
    [ledgers]
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      ({ option }) =>
        option.label.toLowerCase().includes(q) || !!option.keywords?.toLowerCase().includes(q)
    );
  }, [options, query]);

  const isSelected = (ledger: LedgerOption) => value.some((entry) => entry.id === ledger.id);
  const toggle = (ledger: LedgerOption) =>
    onChange(
      isSelected(ledger) ? value.filter((entry) => entry.id !== ledger.id) : [...value, ledger]
    );
  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={[styles.selector, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        {value.length ? (
          <View style={styles.chips}>
            {value.map((ledger) => (
              <Chip key={ledger.id} compact onClose={() => toggle(ledger)}>
                {ledgerLabel(ledger)}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>{label}</Text>
        )}
        <Icon source="chevron-down" size={20} color={palette.textSecondary} />
      </Pressable>
      {isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      <Portal>
        <Modal
          visible={open}
          onDismiss={close}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={close} />
              <Appbar.Content title={label} />
            </Appbar.Header>
            <Searchbar
              placeholder={dictionary.organizationForm.search}
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={({ ledger }) => String(ledger.id)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={
                isLoading ? undefined : (
                  <Text style={[styles.empty, { color: palette.textSecondary }]}>
                    {t.mobile.noLedgers}
                  </Text>
                )
              }
              renderItem={({ item: { ledger, option } }) => {
                const selected = isSelected(ledger);
                return (
                  <List.Item
                    title={option.label}
                    description={option.description}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    onPress={() => toggle(ledger)}
                    left={(props) => (
                      <List.Icon
                        {...props}
                        icon={selected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                        color={selected ? palette.primary : props.color}
                      />
                    )}
                  />
                );
              }}
            />
          </SafeAreaView>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    minHeight: 48,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1, margin: 0 },
  search: { margin: 12 },
  empty: { textAlign: 'center', padding: 24 },
});
