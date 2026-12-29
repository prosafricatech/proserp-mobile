// Port of live-repo fuelStation/shifts/SaleShiftForm/CashierAccordion.jsx: one cashier of the
// shift as a collapsible card (closed at first) with four tabs: Pump Readings, Fuel Vouchers,
// Adjustments and Cash Reconciliation. The fuels of the cashier's pumps
// (cashierPumpProducts) feed the voucher, adjustment and reconciliation tabs.
//
// Web mounts every cashier's tabs at once and keeps local copies of the vouchers, adjustments
// and readings; mobile mounts a cashier's tabs the first time the card opens (the reconciliation
// figures that are saved are computed from the form, see shiftMath) and reads the form directly.

import React, { useMemo, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import TabChips from './fields/TabChips';
import { useShiftForm } from './ShiftFormContext';
import { cashierPumpProducts } from './shiftMath';
import AdjustmentsTab from './tabs/adjustments/AdjustmentsTab';
import CashReconciliation from './tabs/CashReconciliation';
import FuelVouchersTab from './tabs/fuelVouchers/FuelVouchersTab';
import PumpReadings from './tabs/PumpReadings';

const t = dictionary.fuelStations.shifts;

const NO_PUMPS: number[] = [];

export default function CashierAccordion({ index }: { index: number }) {
  const { palette } = useAppTheme();
  const { form, station } = useShiftForm();
  const name = useWatch({ control: form.control, name: `cashiers.${index}.name` });
  const selectedPumps =
    useWatch({ control: form.control, name: `cashiers.${index}.selected_pumps` }) ?? NO_PUMPS;
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState(false);
  const [tab, setTab] = useState(0);

  const pumpProducts = useMemo(
    () => cashierPumpProducts(station, selectedPumps),
    [station, selectedPumps]
  );

  const toggle = () => {
    setExpanded((value) => !value);
    setOpened(true);
  };

  const hidden = (tabIndex: number) => (tab === tabIndex ? null : styles.hidden);

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ expanded }}
        onPress={toggle}
        style={styles.summary}
      >
        <View
          style={[styles.expandIcon, { borderColor: expanded ? palette.primary : palette.divider }]}
        >
          <Icon
            source={expanded ? 'minus' : 'plus'}
            size={20}
            color={expanded ? palette.primary : palette.textSecondary}
          />
        </View>
        <Text style={[styles.name, { color: palette.textPrimary }]}>{name}</Text>
      </Pressable>

      {opened ? (
        <View style={[styles.details, expanded ? null : styles.hidden]}>
          <TabChips
            tabs={[
              t.tabs.pumpReadings,
              t.tabs.fuelVouchers,
              t.tabs.adjustments,
              t.tabs.cashReconciliation,
            ]}
            active={tab}
            onChange={setTab}
          />
          <View style={hidden(0)}>
            <PumpReadings cashierIndex={index} />
          </View>
          <View style={hidden(1)}>
            <FuelVouchersTab cashierIndex={index} cashierPumpProducts={pumpProducts} />
          </View>
          <View style={hidden(2)}>
            <AdjustmentsTab cashierIndex={index} cashierPumpProducts={pumpProducts} />
          </View>
          <View style={hidden(3)}>
            <CashReconciliation cashierIndex={index} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderTopWidth: 2, borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 12 },
  expandIcon: {
    borderWidth: 1,
    borderRadius: 4,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, marginRight: 28 },
  details: { paddingHorizontal: 12, paddingBottom: 16, gap: 12 },
  hidden: { display: 'none' },
});
