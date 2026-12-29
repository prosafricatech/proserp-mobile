import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { TrialBalanceData } from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { hasNetBalance, hasPeriodActivity, type PeriodView } from '../periodColumns';
import { PeriodHead, PeriodRow } from '../PeriodFigures';

const t = dictionary.accounts.reports;

// MUI action.hover, the shade of web's odd rows.
const hoverShade = (isDark: boolean) => (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)');

// Port of live-repo accounts/reports/"trial balance"/TrialBalanceOnScreen.jsx: the printed-on
// date, then every ledger with activity (or a net balance, in the net-only view) and the TOTAL.
export default function TrialBalanceOnScreen({
  reportData,
  organization,
  netOnly = false,
  closingOnly = false,
}: { reportData: TrialBalanceData; organization?: Organization } & PeriodView) {
  const { palette, isDark } = useAppTheme();
  const view = { netOnly, closingOnly };

  const mainColor = organization?.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization?.settings?.contrast_text || '#FFFFFF';

  const ledgers = reportData.ledgers.filter((ledger) =>
    netOnly ? hasNetBalance(ledger, closingOnly) : hasPeriodActivity(ledger, closingOnly)
  );

  return (
    <View>
      <Divider style={styles.divider} />
      <Text style={[styles.printedOnLabel, { color: headerColor }]}>{t.common.printedOn}</Text>
      <Text style={[styles.printedOn, { color: palette.textPrimary }]}>
        {readableDate(undefined, true)}
      </Text>

      <View style={[styles.table, { backgroundColor: palette.paper }]}>
        <PeriodHead
          leadingLabels={[t.common.serialNumber, t.trialBalance.ledgerName]}
          filters={reportData.filters}
          backgroundColor={mainColor}
          color={contrastText}
          {...view}
        />
        {ledgers.map((ledger, index) => (
          <PeriodRow
            key={`${ledger.id ?? ledger.name}-${index}`}
            node={ledger}
            serial={index + 1}
            label={ledger.name ?? ''}
            backgroundColor={index % 2 === 0 ? palette.paper : hoverShade(isDark)}
            {...view}
          />
        ))}
        <PeriodRow
          node={reportData.totals}
          label={t.common.total.toUpperCase()}
          nameBold
          figuresBold
          backgroundColor={mainColor}
          color={contrastText}
          {...view}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { marginVertical: 20 },
  printedOnLabel: { fontFamily: fonts.medium, fontSize: 16 },
  printedOn: { fontSize: 14, marginBottom: 8 },
  table: { borderRadius: 4, overflow: 'hidden', elevation: 1 },
});
