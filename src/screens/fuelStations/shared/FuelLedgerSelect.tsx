// Port of live-repo accounts/ledgers/forms/LedgerSelect.tsx (single select) for the sales shift
// form: the same field as components/form/LedgerSelect, with the same props and filters, but its
// ledgers come from useFuelLedgerOptions, the chart of accounts saved on the device for offline
// shift drafts. For web's `multiple` mode, build a multi-select from useFuelLedgerOptions.

import React, { useMemo } from 'react';
import { ProgressBar } from 'react-native-paper';
import type { LedgerOption } from '../../../api/modules/accounts/ledgers/services';
import { ledgerSelectOption, type LedgerFilters } from '../../../components/form/LedgerSelect';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useFuelLedgerOptions } from './fuelReferenceQueries';

type Props = LedgerFilters & {
  label?: string;
  /** The selected ledger's id. */
  value: number | string | null | undefined;
  onChange: (ledger: LedgerOption | null) => void;
  /** Web addedLedger: offered even when it falls outside the filters. */
  addedLedger?: LedgerOption | null;
  showCurrency?: boolean;
  error?: string;
  disabled?: boolean;
  icon?: string;
};

export default function FuelLedgerSelect({
  label = dictionary.accounts.forms.ledgers.select.label,
  value,
  onChange,
  addedLedger = null,
  showCurrency = true,
  error,
  disabled,
  icon,
  ...filters
}: Props) {
  const { palette } = useAppTheme();
  const { ledgers, isLoading } = useFuelLedgerOptions(filters);

  const choices = useMemo(
    () =>
      addedLedger && !ledgers.some((ledger) => ledger.id === addedLedger.id)
        ? [...ledgers, addedLedger]
        : ledgers,
    [ledgers, addedLedger]
  );
  const options = useMemo(
    () => choices.map((ledger) => ledgerSelectOption(ledger, showCurrency)),
    [choices, showCurrency]
  );

  return (
    <>
      <SelectInput
        label={label}
        icon={icon}
        options={options}
        value={value === null || value === undefined ? '' : String(value)}
        error={error}
        disabled={disabled}
        onChange={(option) =>
          onChange(choices.find((ledger) => String(ledger.id) === option.value) ?? null)
        }
      />
      {isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}
    </>
  );
}
