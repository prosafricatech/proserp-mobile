import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import React, { useImperativeHandle, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { deliverablesApi } from '../../../../../../../../api/modules/projectManagement/deliverables/services';
import { useAuth } from '../../../../../../../../auth/AuthProvider';
import AmountField from '../../../../../../../../components/form/AmountField';
import LedgerSelect from '../../../../../../../../components/form/LedgerSelect';
import PickerField, {
  useDebouncedValue,
  type PickerFieldOption,
} from '../../../../../../../../components/form/pickers/PickerField';
import TextField from '../../../../../../../../components/form/TextField';
import { dictionary } from '../../../../../../../../i18n';
import { fonts } from '../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../../projectQueries';
import type { FlatDeliverable } from '../../../../../../shared/flatten';
import {
  twoDecimals,
  type ClaimDeliverableLine,
  type ClaimDeliverableRef,
  type ClaimLineFormHandle,
} from '../../claimFormLines';

const t = dictionary.projectManagement.claims.claimedDeliverables;
const sh = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

const REVENUE_GROUPS = ['Revenue', 'Accounts Receivable'];

const schema = yup.object({
  project_deliverable_id: yup
    .number()
    .required(t.errors.deliverableRequired)
    .typeError(t.errors.deliverableRequired),
  revenue_ledger_id: yup
    .number()
    .required(t.errors.revenueLedgerRequired)
    .typeError(t.errors.revenueLedgerRequired),
  certified_quantity: yup
    .number()
    .required(t.errors.quantityRequired)
    .positive(t.errors.quantityPositive)
    .typeError(t.errors.quantityValid),
});

// Quantities and rates are kept as typed text (AmountField); the line gets numbers.
type FormValues = {
  project_deliverable_id: number | null;
  revenue_ledger_id: number | null;
  certified_quantity: string;
  rate: string;
  remarks: string;
};

const amountText = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === '' ? '' : String(value);

// Web getOptionLabel / renderOption of the deliverable Autocomplete.
const codeAndDescription = (deliverable: ClaimDeliverableRef) =>
  `${deliverable.code ? `${deliverable.code} - ` : ''}${deliverable.description ?? ''}`;
const selectedDeliverableLabel = (deliverable: ClaimDeliverableRef) =>
  `${codeAndDescription(deliverable)}${
    deliverable.top_group_name ? ` [${deliverable.top_group_name}]` : ''
  }`;
const groupPath = (deliverable: FlatDeliverable) =>
  deliverable.top_group_name
    ? `${deliverable.top_group_name}${
        deliverable.group_name && deliverable.group_name !== deliverable.top_group_name
          ? ` → ${deliverable.group_name}`
          : ''
      }`
    : undefined;
const matchesSearch = (deliverable: FlatDeliverable, term: string) =>
  [
    deliverable.description,
    deliverable.code,
    deliverable.top_group_name,
    deliverable.group_name,
  ].some((value) => !!value?.toLowerCase().includes(term));

type Props = {
  // The line a row edits (web deliverableItem); none for the add form.
  line?: ClaimDeliverableLine;
  // Every deliverable of the project (web getAllDeliverables of the profile's deliverable_groups).
  deliverables: FlatDeliverable[];
  // The claim's currency: only its deliverables are offered.
  currencyId: number | null;
  // The claim date (ISO), the "as at" of the uncertified quantity.
  claimDate: string;
  // Adds the line (add form) or replaces the edited one (row).
  onSubmitLine: (line: ClaimDeliverableLine) => void;
  // Web setShowForm(false): back to the row.
  onCloseEdit?: () => void;
  ref?: React.Ref<ClaimLineFormHandle<ClaimDeliverableLine>>;
};

// Port of live-repo projectManagement/projects/profile/claims/form/tab/claimedDeliverables/
// ClaimedDeliverablesItemForm.tsx: the claimed deliverable line form, used to add a line and,
// inside a row, to edit one. It gets the deliverables as props: the claim form renders in a
// Portal, outside the project profile.
export default function ClaimedDeliverablesItemForm({
  line,
  deliverables,
  currencyId,
  claimDate,
  onSubmitLine,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [unitToDisplay, setUnitToDisplay] = useState<string | undefined>(
    line?.unit_symbol || line?.measurement_unit?.symbol
  );
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      project_deliverable_id: line?.project_deliverable_id || line?.project_deliverable?.id || null,
      revenue_ledger_id: line?.revenue_ledger_id || line?.revenue_ledger?.id || null,
      certified_quantity: amountText(line?.certified_quantity || ''),
      rate: amountText(line?.rate ? line.rate : line?.project_deliverable?.contract_rate),
      remarks: line?.remarks || '',
    },
  });
  const [deliverableId, revenueLedgerId, quantity, rate] = useWatch({
    control,
    name: ['project_deliverable_id', 'revenue_ledger_id', 'certified_quantity', 'rate'],
  });

  // ---------- Deliverable options ----------
  const deliverablesByCurrency = useMemo(
    () =>
      deliverables.filter((deliverable) => Number(deliverable.currency_id) === Number(currencyId)),
    [deliverables, currencyId]
  );
  // Web: every deliverable of the claim's currency when the list opens; matches from the second
  // typed character on (description, code or group names), after a 300 ms pause.
  const options = useMemo<PickerFieldOption[]>(() => {
    let shown: FlatDeliverable[] = [];
    if (search.length === 0) shown = deliverablesByCurrency;
    else if (search.length >= 2 && debouncedSearch.length >= 2) {
      const term = debouncedSearch.toLowerCase();
      shown = deliverablesByCurrency.filter((deliverable) => matchesSearch(deliverable, term));
    }
    return shown.map((deliverable) => ({
      key: String(deliverable.id),
      label: codeAndDescription(deliverable),
      description: groupPath(deliverable),
    }));
  }, [search, debouncedSearch, deliverablesByCurrency]);

  // The picked deliverable, else the line's own (a deliverable outside the options).
  const selectedDeliverable: ClaimDeliverableRef | undefined =
    deliverables.find((deliverable) => deliverable.id === deliverableId) ??
    (line && deliverableId === (line.project_deliverable_id || line.project_deliverable?.id)
      ? (line.project_deliverable ?? undefined)
      : undefined);

  // ---------- Uncertified quantity ----------
  // Web showDelUncertifiedQTY, as at the claim date, when a deliverable is picked and when a row
  // opens; the quantity field shows a progress bar meanwhile.
  // WEB-QUIRK: the answer is kept on the line (response_uncertified_quantity) but never checked
  // against the certified quantity (certificates do check theirs).
  const uncertifiedQuery = useQuery({
    queryKey: projectKeys.deliverables.uncertifiedQuantity(
      organizationId,
      deliverableId ?? undefined,
      claimDate
    ),
    queryFn: () => deliverablesApi.uncertifiedQuantity(Number(deliverableId), claimDate),
    enabled: !!deliverableId,
  });
  const responseUncertifiedQuantity = uncertifiedQuery.data
    ? Number(line?.certified_quantity || 0) + (uncertifiedQuery.data.uncertified_quantity ?? 0)
    : line?.response_uncertified_quantity;

  // Web: amount = rate × quantity (read only).
  const calculatedAmount = (Number(rate) || 0) * (Number(quantity) || 0);

  // ---------- Submit ----------
  // Web updateItems: the form values with the picked deliverable; a row keeps its other keys.
  const buildLine = (values: FormValues): ClaimDeliverableLine => {
    const picked = deliverables.find(
      (deliverable) => deliverable.id === values.project_deliverable_id
    );
    const formLine: ClaimDeliverableLine = {
      project_deliverable_id: values.project_deliverable_id ?? undefined,
      revenue_ledger_id: values.revenue_ledger_id ?? undefined,
      certified_quantity: Number(values.certified_quantity),
      rate: values.rate === '' ? undefined : Number(values.rate),
      remarks: values.remarks,
      response_uncertified_quantity: responseUncertifiedQuantity,
      amount: calculatedAmount,
      // Web sets the found option, so a deliverable outside the options left the line without
      // one and its row crashed; mobile keeps the line's own then.
      project_deliverable: picked ?? line?.project_deliverable,
    };
    return line ? { ...line, ...formLine } : formLine;
  };

  const submit = () =>
    void handleSubmit((values) => {
      onSubmitLine(buildLine(values));
      onCloseEdit?.();
    })();

  useImperativeHandle(ref, () => ({
    submit: () =>
      new Promise<ClaimDeliverableLine | null>((resolve, reject) => {
        handleSubmit(
          (values) => {
            try {
              const built = buildLine(values);
              onCloseEdit?.();
              resolve(built);
            } catch (error) {
              reject(error);
            }
          },
          () => resolve(null)
        )().catch(reject);
      }),
    isDirty: () => isDirty,
  }));

  // ---------- Handlers ----------
  const selectDeliverable = (key: string | null) => {
    const picked = deliverablesByCurrency.find((deliverable) => String(deliverable.id) === key);
    setUnitToDisplay(picked?.unit_symbol);
    setValue('rate', amountText(picked?.contract_rate));
    setValue('project_deliverable_id', picked ? picked.id : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  // ---------- Render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <PickerField
        label={t.labels.deliverable}
        options={options}
        selectedKey={deliverableId ? String(deliverableId) : null}
        selectedLabel={selectedDeliverable ? selectedDeliverableLabel(selectedDeliverable) : ''}
        onSelect={selectDeliverable}
        onSearchChange={setSearch}
        error={errors.project_deliverable_id?.message}
      />

      <LedgerSelect
        label={t.labels.revenueLedger}
        allowedGroups={REVENUE_GROUPS}
        value={revenueLedgerId}
        error={errors.revenue_ledger_id?.message}
        onChange={(ledger) =>
          setValue('revenue_ledger_id', ledger ? ledger.id : null, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />

      {uncertifiedQuery.isFetching ? (
        <View style={styles.progress}>
          <ProgressBar indeterminate color={palette.primary} />
        </View>
      ) : (
        <AmountField
          control={control}
          name="certified_quantity"
          // Web shows the unit symbol inside the field, at its end.
          label={
            unitToDisplay
              ? `${t.labels.certifiedQuantity} (${unitToDisplay})`
              : t.labels.certifiedQuantity
          }
        />
      )}

      <AmountField control={control} name="rate" label={t.labels.rate} />

      <Text style={[styles.label, { color: palette.textSecondary }]}>{t.labels.amount}</Text>
      <TextInput
        mode="outlined"
        editable={false}
        value={twoDecimals(calculatedAmount)}
        accessibilityLabel={`${t.labels.amount}: ${twoDecimals(calculatedAmount)}`}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        textColor={palette.textPrimary}
        style={[styles.readOnly, { backgroundColor: palette.background }]}
      />

      <TextField
        control={control}
        name="remarks"
        label={t.labels.remarks}
        multiline
        numberOfLines={2}
      />

      <View style={styles.actions}>
        {line && onCloseEdit ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.error}
            accessibilityLabel={tips.cancelEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button mode="contained" icon={line ? 'check' : 'plus'} onPress={submit}>
          {line ? sh.done : sh.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  progress: { paddingVertical: 24 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  readOnly: { marginBottom: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
