import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { ScrollView, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { Button, Checkbox, Chip, Dialog, Divider, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../../api/client';
import { claimsApi } from '../../../../../../api/modules/projectManagement/claims/services';
import type {
  Claim,
  ClaimPayload,
  DeliverableGroup,
} from '../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../../components/form/SelectField';
import TextField from '../../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { useTermsAndInstructions } from '../../../../../pos/counter/salesListItem/invoice/invoiceQueries';
import TermsAndInstructionsField from '../../../../../pos/counter/salesListItem/invoice/TermsAndInstructionsField';
import { useCurrencies } from '../../../../../masters/currencies/currencyQueries';
import { projectKeys } from '../../../../projectQueries';
import { flattenDeliverables } from '../../../../shared/flatten';
import ClaimAlert from '../ClaimAlert';
import {
  claimLinesPayload,
  grossAmountOf,
  netAdjustmentsOf,
  summaryAmount,
  withPercentageAmounts,
  type ClaimAdjustmentLine,
  type ClaimDeliverableLine,
  type ClaimLineFormHandle,
} from './claimFormLines';
import ProjectClaimsAdjustments from './tab/adjustments/ProjectClaimsAdjustments';
import ProjectClaimsAdjustmentsRow from './tab/adjustments/ProjectClaimsAdjustmentsRow';
import ClaimedDeliverablesItemForm from './tab/claimedDeliverables/ClaimedDeliverablesItemForm';
import ClaimedDeliverablesItemRow from './tab/claimedDeliverables/ClaimedDeliverablesItemRow';

const c = dictionary.projectManagement.claims;
const t = c.form;
const clearDateLabel = dictionary.projectManagement.core.documentFilters.clearDate;

const schema = yup.object({
  remarks: yup.string().required(t.errors.remarksRequired),
  claim_date: yup.string().required(t.errors.claimDateRequired),
  currency_id: yup.number().required(t.errors.currencyRequired).positive(t.errors.invalidCurrency),
});

// Web defaultValues: everything here goes in the payload, with the two line lists.
type FormValues = {
  id?: number;
  project_id?: number | string;
  remarks: string;
  claim_date: string;
  currency_id: number | null;
  vat_percentage?: number | null;
  due_date: string;
  customer_reference: string;
  terms_and_instructions: string;
};

// Header fields a 400 response may name (mobile shows those errors under the fields).
const HEADER_FIELDS: (keyof FormValues)[] = [
  'remarks',
  'claim_date',
  'currency_id',
  'due_date',
  'customer_reference',
  'terms_and_instructions',
];

const replaceAt = <T,>(items: T[], index: number, item: T) =>
  items.map((current, position) => (position === index ? item : current));
const removeAt = <T,>(items: T[], index: number) =>
  items.filter((_, position) => position !== index);

// Stable keys for the rows (new lines have no id). A line object is never changed, only
// replaced, so a removed row does not hand its editor to the next one (web keys rows by index).
const lineKeys = new WeakMap<object, string>();
let nextLineKey = 0;
const lineKey = (line: object) => {
  let key = lineKeys.get(line);
  if (!key) {
    nextLineKey += 1;
    key = `line-${nextLineKey}`;
    lineKeys.set(line, key);
  }
  return key;
};

// The open row editors, by the line they edit, for "Add Item & Submit".
function trackRowForm<L>(
  forms: Map<L, ClaimLineFormHandle<L>>,
  line: L,
  handle: ClaimLineFormHandle<L> | null
) {
  if (handle) forms.set(line, handle);
  else forms.delete(line);
}

type InvoiceFieldsProps = {
  control: Control<FormValues>;
  claimDate: string;
  dueDate: string;
  dueDateError?: string;
  onDueDateChange: (value: string) => void;
};

// Web generatesInvoiceNow block: the Customer Invoice's due date, reference and terms. Its own
// component so the saved terms (GET /terms-and-instructions) load only when it shows (web
// enabled: generatesInvoiceNow).
function ClaimInvoiceFields({
  control,
  claimDate,
  dueDate,
  dueDateError,
  onDueDateChange,
}: InvoiceFieldsProps) {
  const termsQuery = useTermsAndInstructions();

  return (
    <>
      <ClaimAlert severity="info" message={t.messages.postsToInvoice} />
      <DateTimeInput
        label={t.labels.invoiceDueDate}
        value={dueDate || null}
        minDate={claimDate || null}
        clearLabel={clearDateLabel}
        error={dueDateError}
        onChange={(value) => onDueDateChange(value ?? '')}
      />
      <TextField control={control} name="customer_reference" label={t.labels.customerReference} />
      <TermsAndInstructionsField
        control={control}
        name="terms_and_instructions"
        label={t.labels.termsAndInstructions}
        suggestions={termsQuery.data ?? []}
      />
    </>
  );
}

export type ProjectClaimsFormProps = {
  // GET /project-payment-claims/{id}/details of the claim to edit; none for a new claim.
  claim?: Claim | null;
  // The open project (web useProjectProfile().project.id); none on the org-wide list.
  projectId?: number;
  // The project's deliverable groups (web useProjectProfile().deliverable_groups): the line
  // form offers their deliverables. Passed in: the form renders in a Portal.
  deliverableGroups: DeliverableGroup[];
  onClose: () => void;
  // Success messages go to the caller's snackbar (web shows them app-wide).
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/form/ProjectClaimsForm.tsx: create
// or edit a project payment claim: the header (date, currency, remarks and, when the claim posts
// straight to a Customer Invoice, its due date, reference and terms), the summary, and the
// Claimed Deliverables and Adjustments tabs.
export default function ProjectClaimsForm({
  claim = null,
  projectId,
  deliverableGroups,
  onClose,
  onNotice,
}: ProjectClaimsFormProps) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const settings = organization?.settings;
  // Web: this submit posts straight to a real Customer Invoice only when the organization
  // generates invoices for claims and does not defer invoicing (an approval chain can still
  // hold it on the backend; the fields are then used when the claim is invoiced later).
  const generatesInvoiceNow =
    !!settings?.generate_invoices_for_project_certificates &&
    !settings?.defer_project_certificate_invoicing;
  const currencies = useCurrencies();
  const [today] = useState(() => dayjs().toISOString());

  // ---------- Lines ----------
  const [deliverableItems, setDeliverableItems] = useState<ClaimDeliverableLine[]>(
    claim?.claim_items ?? []
  );
  const [adjustments, setAdjustments] = useState<ClaimAdjustmentLine[]>(claim?.adjustments ?? []);
  const deliverables = useMemo(() => flattenDeliverables(deliverableGroups), [deliverableGroups]);

  // ---------- Form state ----------
  const [activeTab, setActiveTab] = useState(0);
  const [showWarning, setShowWarning] = useState(false);
  // Web setError('claimed_deliverables'): shown while the claim has no deliverable line.
  const [linesError, setLinesError] = useState('');
  const [notice, setNotice] = useState('');
  // Web clearFormKey: a new key empties an add form.
  const [deliverableFormKey, setDeliverableFormKey] = useState(0);
  const [adjustmentFormKey, setAdjustmentFormKey] = useState(0);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: claim?.id,
      project_id: claim?.project_id || projectId,
      remarks: claim?.remarks || '',
      currency_id: claim?.currency_id || 1,
      vat_percentage: claim
        ? claim.vat_percentage
        : settings?.vat_registered
          ? settings?.vat_percentage || 0
          : 0,
      claim_date: claim?.claim_date ? dayjs(claim.claim_date).toISOString() : today,
      due_date: claim?.customer_invoice?.due_date
        ? dayjs(claim.customer_invoice.due_date).toISOString()
        : '',
      customer_reference: claim?.customer_invoice?.customer_reference || '',
      terms_and_instructions: claim?.customer_invoice?.terms_and_instructions || '',
    },
  });
  const [claimDate, currencyId, vatPercentageValue, dueDate] = useWatch({
    control,
    name: ['claim_date', 'currency_id', 'vat_percentage', 'due_date'],
  });
  const vatPercentage = Number(vatPercentageValue || 0);

  // ---------- Amounts (web ACCURATE AMOUNT CALCULATION) ----------
  const grossAmount = grossAmountOf(deliverableItems);
  // Web re-derives the "% of Gross" adjustments whenever the gross changes.
  const shownAdjustments = withPercentageAmounts(adjustments, grossAmount);
  const netAdjustments = netAdjustmentsOf(shownAdjustments);
  // VAT is on the gross, before adjustments.
  const vatAmount = (grossAmount * vatPercentage) / 100;
  const subtotal = grossAmount + netAdjustments;
  const grandTotal = subtotal + vatAmount;

  // ---------- Save mutation ----------
  const saveClaim = useMutation({
    mutationFn: (payload: ClaimPayload) =>
      claim ? claimsApi.update({ ...payload, id: claim.id }) : claimsApi.create(payload),
    onSuccess: () => {
      // Every claim query (both lists, the details a preview or edit reads) is under this key.
      void queryClient.invalidateQueries({ queryKey: projectKeys.claims.all(organizationId) });
      onNotice(claim ? t.messages.updated : t.messages.created);
      onClose();
    },
    onError: (error) => {
      // Web shows the message only; mobile also puts header field errors under the fields.
      const fieldErrors = getFieldErrors(error);
      HEADER_FIELDS.filter((field) => fieldErrors[field]).forEach((field) =>
        setError(field, { type: 'server', message: fieldErrors[field] })
      );
      setNotice(getErrorMessage(error, c.common.somethingWentWrong));
    },
  });

  // ---------- Submit ----------
  // Web submitForm: the header values with both line lists.
  const save = (
    values: FormValues,
    lines: ClaimDeliverableLine[],
    adjustmentLines: ClaimAdjustmentLine[]
  ) =>
    saveClaim.mutate({
      ...values,
      currency_id: Number(values.currency_id),
      ...claimLinesPayload(lines, withPercentageAmounts(adjustmentLines, grossAmountOf(lines))),
    });

  // The open line forms: the two add forms and the rows being edited.
  const deliverableAddForm = useRef<ClaimLineFormHandle<ClaimDeliverableLine> | null>(null);
  const adjustmentAddForm = useRef<ClaimLineFormHandle<ClaimAdjustmentLine> | null>(null);
  const deliverableRowForms = useRef(
    new Map<ClaimDeliverableLine, ClaimLineFormHandle<ClaimDeliverableLine>>()
  );
  const adjustmentRowForms = useRef(
    new Map<ClaimAdjustmentLine, ClaimLineFormHandle<ClaimAdjustmentLine>>()
  );

  // Web asks first when its isDirty flag is set (by whichever line form changed last); mobile
  // asks each open line form, on both tabs.
  const hasUnaddedLine = () =>
    [
      deliverableAddForm.current,
      adjustmentAddForm.current,
      ...deliverableItems.map((line) => deliverableRowForms.current.get(line)),
      ...adjustments.map((line) => adjustmentRowForms.current.get(line)),
    ].some((form) => !!form?.isDirty());

  // Web onSubmit: the header is checked, then the deliverable lines, then the open line forms.
  const submit = () => {
    setLinesError('');
    void handleSubmit((values) => {
      if (deliverableItems.length === 0) {
        setLinesError(t.errors.atLeastOneDeliverable);
        return;
      }
      if (hasUnaddedLine()) {
        setShowWarning(true);
        return;
      }
      save(values, deliverableItems, adjustments);
    })();
  };

  // Web handleConfirmSubmitWithoutAdd: the add forms are emptied and the claim is saved with
  // the lines on the lists.
  const submitWithoutAdding = () => {
    setShowWarning(false);
    setDeliverableFormKey((key) => key + 1);
    setAdjustmentFormKey((key) => key + 1);
    void handleSubmit((values) => save(values, deliverableItems, adjustments))();
  };

  // Deviation (user decision, 2026-12-23): web's "Add Item & Submit" makes the open forms of the
  // tab on screen add their line; on Claimed Deliverables it then saves the line list it held
  // before the add (the new line is missing), and on Adjustments it posts the header values alone
  // (watch(): no claimed_deliverables or adjustments). A row being edited is updated but never
  // submits, and web's single isDirty flag follows whichever form changed last. Mobile applies
  // every open line form that holds input, on both tabs (add forms first, then the rows being
  // edited), stops at the first one with errors (its tab opens; nothing is saved) and, when all
  // are valid, saves the claim once through the normal submit path with the updated lists.
  const applying = useRef(false);
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (applying.current) return;
    applying.current = true;
    setShowWarning(false);

    let nextDeliverables = deliverableItems;
    let nextAdjustments = adjustments;
    let addedDeliverable = false;
    let addedAdjustment = false;
    let allApplied = false;
    try {
      const deliverableAdd = deliverableAddForm.current;
      if (deliverableAdd?.isDirty()) {
        const line = await deliverableAdd.submit();
        if (!line) {
          setActiveTab(0);
          return;
        }
        nextDeliverables = [...nextDeliverables, line];
        addedDeliverable = true;
      }
      const adjustmentAdd = adjustmentAddForm.current;
      if (adjustmentAdd?.isDirty()) {
        const line = await adjustmentAdd.submit();
        if (!line) {
          setActiveTab(1);
          return;
        }
        nextAdjustments = [...nextAdjustments, line];
        addedAdjustment = true;
      }
      for (const [index, line] of deliverableItems.entries()) {
        const form = deliverableRowForms.current.get(line);
        if (!form?.isDirty()) continue;
        const updated = await form.submit();
        if (!updated) {
          setActiveTab(0);
          return;
        }
        nextDeliverables = replaceAt(nextDeliverables, index, updated);
      }
      for (const [index, line] of adjustments.entries()) {
        const form = adjustmentRowForms.current.get(line);
        if (!form?.isDirty()) continue;
        const updated = await form.submit();
        if (!updated) {
          setActiveTab(1);
          return;
        }
        nextAdjustments = replaceAt(nextAdjustments, index, updated);
      }
      allApplied = true;
    } catch (error) {
      setNotice(getErrorMessage(error, c.common.somethingWentWrong));
    } finally {
      applying.current = false;
      // The lines applied so far stay on the lists (their row editors have closed).
      if (nextDeliverables !== deliverableItems) setDeliverableItems(nextDeliverables);
      if (nextAdjustments !== adjustments) setAdjustments(nextAdjustments);
      if (addedDeliverable) setDeliverableFormKey((key) => key + 1);
      if (addedAdjustment) setAdjustmentFormKey((key) => key + 1);
    }

    // The state above is not rendered yet: save with the new lists.
    if (allApplied) {
      void handleSubmit((values) => save(values, nextDeliverables, nextAdjustments))();
    }
  };

  // ---------- Render ----------
  const tabs = [t.tabs.claimedDeliverables, t.tabs.adjustments];
  const summaryRow = (
    label: string,
    value: number,
    valueStyle?: StyleProp<TextStyle>,
    labelStyle?: StyleProp<TextStyle>
  ) => (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, { color: palette.textPrimary }, labelStyle]}>{label}</Text>
      <Text style={[styles.summaryValue, { color: palette.textPrimary }, valueStyle]}>
        {summaryAmount(value)}
      </Text>
    </View>
  );
  const vatLabel = format(t.labels.vat, { percentage: String(vatPercentageValue || 0) });

  return (
    <>
      <FullScreenDialog
        title={claim ? format(t.titles.edit, { no: claim.claimNo ?? '' }) : t.titles.new}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        dismissable={!saveClaim.isPending}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button onPress={onClose} disabled={saveClaim.isPending}>
              {t.buttons.cancel}
            </Button>
            {activeTab === 0 ? (
              <Button mode="outlined" onPress={() => setActiveTab(1)}>
                {t.buttons.next}
              </Button>
            ) : (
              <Button
                mode="contained"
                loading={saveClaim.isPending}
                disabled={saveClaim.isPending}
                onPress={submit}
              >
                {claim ? t.buttons.updateClaim : t.buttons.createClaim}
              </Button>
            )}
          </>
        }
      >
        {/* ---------- Header ---------- */}
        <DateTimeInput
          label={t.labels.claimDate}
          value={claimDate || null}
          maxDate={today}
          error={errors.claim_date?.message}
          onChange={(value) =>
            setValue('claim_date', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />

        <SelectInput
          label={c.mobile.currency}
          options={currencies.map((currency) => ({
            value: String(currency.id),
            label: `${currency.name_plural} (${currency.symbol})`,
          }))}
          value={currencyId ? String(currencyId) : ''}
          error={errors.currency_id?.message}
          onChange={(option) =>
            setValue('currency_id', Number(option.value), {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />

        <TextField
          control={control}
          name="remarks"
          label={t.labels.remarks}
          multiline
          numberOfLines={2}
        />

        {generatesInvoiceNow ? (
          <ClaimInvoiceFields
            control={control}
            claimDate={claimDate}
            dueDate={dueDate}
            dueDateError={errors.due_date?.message}
            onDueDateChange={(value) => setValue('due_date', value, { shouldDirty: true })}
          />
        ) : null}

        {/* ---------- Summary ---------- */}
        <View
          style={[styles.summary, { backgroundColor: palette.paper, borderColor: palette.divider }]}
        >
          <Text style={[styles.summaryTitle, { color: palette.textPrimary }]}>
            {t.labels.summary}
          </Text>
          <Divider style={styles.summaryDivider} />
          {summaryRow(t.labels.grossAmount, grossAmount)}
          {adjustments.length > 0
            ? summaryRow(t.labels.netAdjustments, netAdjustments, {
                color: netAdjustments < 0 ? palette.error : palette.success,
              })
            : null}
          {summaryRow(t.labels.subtotal, subtotal, styles.bold, styles.bold)}
          <View style={styles.summaryRow}>
            <View style={styles.vatLabel}>
              <Text style={[styles.summaryLabel, { color: palette.textPrimary }]}>{vatLabel}</Text>
              <Checkbox.Android
                status={vatPercentage > 0 ? 'checked' : 'unchecked'}
                accessibilityLabel={vatLabel}
                onPress={() =>
                  setValue(
                    'vat_percentage',
                    vatPercentage > 0 ? 0 : (settings?.vat_percentage ?? 18),
                    {
                      shouldDirty: true,
                    }
                  )
                }
              />
            </View>
            <Text style={[styles.summaryValue, { color: palette.textPrimary }]}>
              {summaryAmount(vatAmount)}
            </Text>
          </View>
          {summaryRow(
            t.labels.grandTotal,
            grandTotal,
            [styles.grandTotal, { color: palette.primary }],
            styles.grandTotal
          )}
        </View>

        {/* ---------- Tabs ---------- */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {tabs.map((label, position) => (
            <Chip
              key={label}
              selected={activeTab === position}
              showSelectedCheck={false}
              mode={activeTab === position ? 'flat' : 'outlined'}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === position }}
              onPress={() => setActiveTab(position)}
            >
              {label}
            </Chip>
          ))}
        </ScrollView>

        {/* Both tabs stay mounted (web unmounts the other one), so a line typed on one tab is
            still there, and still asked about, after switching. */}
        <View style={activeTab === 0 ? styles.lines : styles.hidden}>
          <ClaimedDeliverablesItemForm
            key={`deliverable-form-${deliverableFormKey}`}
            ref={deliverableAddForm}
            deliverables={deliverables}
            currencyId={currencyId}
            claimDate={claimDate}
            onSubmitLine={(line) => {
              setDeliverableItems((items) => [...items, line]);
              setDeliverableFormKey((key) => key + 1);
            }}
          />
          {deliverableItems.map((line, index) => (
            <ClaimedDeliverablesItemRow
              key={lineKey(line)}
              line={line}
              index={index}
              deliverables={deliverables}
              currencyId={currencyId}
              claimDate={claimDate}
              vatPercentage={vatPercentage}
              onUpdate={(position, updated) => {
                setDeliverableItems((items) => replaceAt(items, position, updated));
                // WEB-QUIRK: finishing a row edit re-keys the add form (web setClearFormKey),
                // which clears a line typed there. Certificates do the same.
                setDeliverableFormKey((key) => key + 1);
              }}
              onRemove={(position) => setDeliverableItems((items) => removeAt(items, position))}
              formRef={(handle) => trackRowForm(deliverableRowForms.current, line, handle)}
            />
          ))}
        </View>

        <View style={activeTab === 1 ? styles.lines : styles.hidden}>
          <ProjectClaimsAdjustments
            key={`adjustment-form-${adjustmentFormKey}`}
            ref={adjustmentAddForm}
            grossAmount={grossAmount}
            onSubmitLine={(line) => {
              setAdjustments((items) => [...items, line]);
              setAdjustmentFormKey((key) => key + 1);
            }}
          />
          {adjustments.map((line, index) => (
            <ProjectClaimsAdjustmentsRow
              key={lineKey(line)}
              adjustment={shownAdjustments[index]}
              index={index}
              grossAmount={grossAmount}
              onUpdate={(position, updated) => {
                setAdjustments((items) => replaceAt(items, position, updated));
                // WEB-QUIRK: finishing a row edit re-keys the add form (web setClearFormKey),
                // which clears a line typed there. Certificates do the same.
                setAdjustmentFormKey((key) => key + 1);
              }}
              onRemove={(position) => setAdjustments((items) => removeAt(items, position))}
              formRef={(handle) => trackRowForm(adjustmentRowForms.current, line, handle)}
            />
          ))}
        </View>

        {linesError && deliverableItems.length === 0 ? (
          <ClaimAlert severity="error" message={linesError} />
        ) : null}
      </FullScreenDialog>

      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <Dialog.Title>{t.titles.unsavedChanges}</Dialog.Title>
          <Dialog.Content>
            <Text>{t.messages.lastItemNotSaved}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.stackedActions}>
            <Button mode="contained" onPress={() => void addAndSubmit()}>
              {t.buttons.addItemAndSubmit}
            </Button>
            <Button mode="outlined" onPress={submitWithoutAdding}>
              {t.buttons.submitWithoutAdding}
            </Button>
            <Button onPress={() => setShowWarning(false)}>{t.buttons.cancel}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  summary: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 8 },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center' },
  summaryDivider: { marginVertical: 4 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 14, flexShrink: 1 },
  summaryValue: { fontSize: 16, fontVariant: ['tabular-nums'], textAlign: 'right' },
  vatLabel: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  bold: { fontFamily: fonts.bold },
  grandTotal: { fontFamily: fonts.bold, fontSize: 18 },
  tabs: { gap: 8, paddingVertical: 4 },
  lines: { gap: 8 },
  hidden: { display: 'none' },
  stackedActions: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
});
