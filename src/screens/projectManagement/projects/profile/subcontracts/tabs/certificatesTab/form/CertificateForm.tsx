// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/form/
// CertificateForm.tsx: the certificate dialog. The header (certificate date, remarks and, when the
// certificate posts straight to a Supplier Bill, that bill's due date and reference), the summary
// (gross, net adjustments, subtotal, VAT on the gross, grand total) and the Certified Tasks /
// Adjustments tabs with their line forms. Submit lives on the Adjustments tab, as on web.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Checkbox,
  Dialog,
  Divider,
  Portal,
  SegmentedButtons,
  Text,
} from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../../../../api/client';
import { certificatesApi } from '../../../../../../../../api/modules/projectManagement/certificates/services';
import type {
  Certificate,
  CertificatePayload,
  Subcontract,
} from '../../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../../../../auth/serverErrors';
import FullScreenDialog from '../../../../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../../../../components/form/DateTimeInput';
import TextField from '../../../../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../../../../i18n';
import { fonts } from '../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../../projectQueries';
import {
  atLeastTwoDecimals,
  certificateLinesPayload,
  followGross,
  grossAmountOf,
  lineKey,
  netAdjustmentsOf,
  type AdjustmentLine,
  type CertifiedTaskLine,
  type LineFormHandle,
} from './certificateLines';
import { LineTextField } from './LineFields';
import CertifiedAdjustments from './tab/adjustments/CertifiedAdjustments';
import CertifiedAdjustmentsRow from './tab/adjustments/CertifiedAdjustmentsRow';
import CertifiedTasksItemForm from './tab/certifiedTasks/CertifiedTasksItemForm';
import CertifiedTasksItemRow from './tab/certifiedTasks/CertifiedTasksItemRow';

const certificatesText = dictionary.projectManagement.certificates;
const t = certificatesText.form;

type Tab = 'tasks' | 'adjustments';

type FormValues = {
  id?: number;
  project_subcontract_id?: number;
  remarks: string;
  certificate_date: string;
  vat_percentage: number;
  due_date: string;
  supplier_reference: string;
};

const schema = yup.object({
  remarks: yup.string().required(t.errors.remarksRequired),
  certificate_date: yup.string().required(t.errors.dateRequired),
});

// The registered line forms, the add form first and then the rows in list order.
const formOrder = (key: string) => (key === 'add' ? -1 : Number(key.slice('row-'.length)));
const orderedForms = (forms: Map<string, LineFormHandle>) =>
  [...forms.entries()].sort(([a], [b]) => formOrder(a) - formOrder(b)).map(([, form]) => form);

type Props = {
  // Edit: the certificate with its items and adjustments (GET /project-subcontract-certificates/{id}).
  certificate?: Certificate;
  // New: the subcontract it certifies.
  subcontract?: Subcontract;
  onClose: () => void;
  // The success message, shown by the list once the dialog has closed.
  onNotice: (message: string, isError?: boolean) => void;
};

export default function CertificateForm({ certificate, subcontract, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const organizationId = authOrganization?.organization.id;
  const settings = authOrganization?.organization.settings;

  // The submit posts straight to a real Supplier Bill (no draft / approval step in between) only
  // when the organization generates bills for certificates and does not defer invoicing.
  const generatesBillNow =
    !!settings?.generate_invoices_for_project_certificates &&
    !settings?.defer_project_certificate_invoicing;
  const organizationVatPercentage: number = settings?.vat_percentage ?? 0;
  const subcontractId = Number(subcontract?.id || certificate?.project_subcontract_id) || undefined;

  const [taskLines, setTaskLines] = useState<CertifiedTaskLine[]>(certificate?.items ?? []);
  const [adjustmentLines, setAdjustmentLines] = useState<AdjustmentLine[]>(
    certificate?.adjustments ?? []
  );
  const [activeTab, setActiveTab] = useState<Tab>('tasks');
  const [showWarning, setShowWarning] = useState(false);
  const [linesError, setLinesError] = useState('');
  const [notice, setNotice] = useState('');
  // A new key clears a tab's add form (web clearFormKey).
  const [tasksFormKey, setTasksFormKey] = useState(0);
  const [adjustmentsFormKey, setAdjustmentsFormKey] = useState(0);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: certificate?.id,
      project_subcontract_id: subcontractId,
      remarks: certificate?.remarks || '',
      vat_percentage:
        certificate?.vat_percentage ??
        (settings?.vat_registered ? settings?.vat_percentage || 0 : 0),
      certificate_date: certificate?.certificate_date
        ? dayjs(certificate.certificate_date).toISOString()
        : dayjs().toISOString(),
      due_date: certificate?.supplier_invoice?.due_date
        ? dayjs(certificate.supplier_invoice.due_date).toISOString()
        : '',
      supplier_reference: certificate?.supplier_invoice?.supplier_reference || '',
    },
  });
  const [certificateDate, vatPercentageValue, dueDate, supplierReference] = useWatch({
    control,
    name: ['certificate_date', 'vat_percentage', 'due_date', 'supplier_reference'],
  });
  const vatPercentage = vatPercentageValue || 0;

  // ---------- real-time calculations ----------
  // VAT is charged on the gross, before adjustments.
  const grossAmount = grossAmountOf(taskLines);
  const adjustments = followGross(adjustmentLines, grossAmount);
  const netAdjustments = netAdjustmentsOf(adjustments);
  const vatAmount = (grossAmount * vatPercentage) / 100;
  const subtotal = grossAmount + netAdjustments;
  const grandTotal = subtotal + vatAmount;

  // ---------- save (web addCertificates / updateCertificates) ----------
  const saveMutation = useMutation({
    mutationFn: (payload: CertificatePayload) =>
      certificate
        ? certificatesApi.update({ ...payload, id: certificate.id })
        : certificatesApi.create(payload),
    onSuccess: (data) => {
      onNotice(data?.message || (certificate ? t.messages.updated : t.messages.created));
      void queryClient.invalidateQueries({
        queryKey: projectKeys.certificates.all(organizationId),
      });
      onClose();
    },
    onError: (error) => {
      // Web shows the message only; mobile also marks the header fields the backend names.
      applyServerErrors(
        error,
        setError,
        generatesBillNow
          ? ['remarks', 'certificate_date', 'due_date', 'supplier_reference']
          : ['remarks', 'certificate_date']
      );
      setNotice(getErrorMessage(error, certificatesText.somethingWentWrong));
    },
  });

  // Web submitForm: the header values with both lists.
  const save = (values: FormValues, tasks: CertifiedTaskLine[], adjustmentList: AdjustmentLine[]) =>
    saveMutation.mutate({
      ...values,
      project_subcontract_id: Number(values.project_subcontract_id),
      ...certificateLinesPayload(tasks, followGross(adjustmentList, grossAmountOf(tasks))),
    });

  // ---------- line forms ----------
  // Every open line form (each tab's add form, and each row editor) registers here, so the form
  // knows whether any of them holds input that is not on its list (web's isDirty flag).
  const taskForms = useRef(new Map<string, LineFormHandle>());
  const adjustmentForms = useRef(new Map<string, LineFormHandle>());
  const trackForm = (
    forms: Map<string, LineFormHandle>,
    key: string,
    form: LineFormHandle | null
  ) => {
    if (form) forms.set(key, form);
    else forms.delete(key);
  };
  const hasUnsavedLine = () =>
    [...taskForms.current.values(), ...adjustmentForms.current.values()].some((form) =>
      form.isDirty()
    );

  // While "Add & Submit" runs: the lists as the line forms change them, ahead of React's render.
  const pendingTasks = useRef<CertifiedTaskLine[] | null>(null);
  const pendingAdjustments = useRef<AdjustmentLine[] | null>(null);
  const addAndSubmitRunning = useRef(false);

  const updateTasks = (update: (current: CertifiedTaskLine[]) => CertifiedTaskLine[]) => {
    if (pendingTasks.current) pendingTasks.current = update(pendingTasks.current);
    setTaskLines(update);
  };
  const updateAdjustments = (update: (current: AdjustmentLine[]) => AdjustmentLine[]) => {
    if (pendingAdjustments.current) pendingAdjustments.current = update(pendingAdjustments.current);
    setAdjustmentLines(update);
  };

  // ---------- submit (web onSubmit) ----------
  const submit = () => {
    setLinesError('');
    void handleSubmit((values) => {
      if (taskLines.length === 0) {
        setLinesError(t.errors.atLeastOneTask);
        return;
      }
      if (hasUnsavedLine()) {
        setShowWarning(true);
        return;
      }
      save(values, taskLines, adjustmentLines);
    })();
  };

  // Web handleConfirmSubmitWithoutAdd: the typed lines are dropped.
  const submitWithoutAdding = () => {
    setShowWarning(false);
    setTasksFormKey((key) => key + 1);
    setAdjustmentsFormKey((key) => key + 1);
    void handleSubmit((values) => save(values, taskLines, adjustmentLines))();
  };

  // Deviation (user decision, 2026-12-23): web's "Add & Submit" asks the mounted line forms to
  // add themselves. Only the open tab's forms exist (the other tab is unmounted, with any line
  // typed there), and the add form then submits with the list from before its own line, so that
  // line is not sent. Mobile keeps both tabs mounted, adds every line typed in an add form or
  // changed in a row editor (tasks, then adjustments; the add form, then the rows), and saves once
  // with those lists through the normal save. A form with errors opens its tab and nothing is
  // sent.
  const addAndSubmit = async () => {
    if (addAndSubmitRunning.current) return;
    addAndSubmitRunning.current = true;
    setShowWarning(false);
    pendingTasks.current = taskLines;
    pendingAdjustments.current = adjustmentLines;
    try {
      const openForms = [
        ...orderedForms(taskForms.current).map((form) => ({ tab: 'tasks' as Tab, form })),
        ...orderedForms(adjustmentForms.current).map((form) => ({
          tab: 'adjustments' as Tab,
          form,
        })),
      ].filter(({ form }) => form.isDirty());

      for (const { tab, form } of openForms) {
        if (!(await form.submit())) {
          setActiveTab(tab);
          return;
        }
      }

      const tasks = pendingTasks.current;
      const adjustmentList = pendingAdjustments.current;
      await handleSubmit((values) => save(values, tasks, adjustmentList))();
    } catch (error) {
      setNotice(getErrorMessage(error, certificatesText.somethingWentWrong));
    } finally {
      pendingTasks.current = null;
      pendingAdjustments.current = null;
      addAndSubmitRunning.current = false;
    }
  };

  const toggleVat = () =>
    setValue('vat_percentage', vatPercentage > 0 ? 0 : organizationVatPercentage, {
      shouldDirty: true,
    });

  const title = certificate
    ? // Web prints "Edit undefined" for a certificate without a number yet.
      format(t.titles.edit, { no: certificate.certificateNo || certificatesText.draftPending })
    : t.titles.new;

  return (
    <>
      <FullScreenDialog
        title={title}
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button onPress={onClose}>{t.buttons.cancel}</Button>
            {activeTab === 'tasks' ? (
              <Button mode="outlined" onPress={() => setActiveTab('adjustments')}>
                {t.buttons.next}
              </Button>
            ) : (
              <>
                <Button mode="outlined" onPress={() => setActiveTab('tasks')}>
                  {t.buttons.previous}
                </Button>
                <Button
                  mode="contained"
                  loading={saveMutation.isPending}
                  disabled={saveMutation.isPending}
                  onPress={submit}
                >
                  {certificate ? t.buttons.updateCertificate : t.buttons.submitCertificate}
                </Button>
              </>
            )}
          </>
        }
      >
        {/* ---------- header ---------- */}
        <View>
          <DateTimeInput
            label={t.labels.certificateDate}
            value={certificateDate || null}
            error={errors.certificate_date?.message}
            onChange={(value) =>
              setValue('certificate_date', value ?? '', { shouldValidate: true })
            }
          />
        </View>
        <View>
          <TextField
            control={control}
            name="remarks"
            label={t.labels.remarks}
            multiline
            numberOfLines={2}
          />
        </View>
        {generatesBillNow ? (
          <>
            <View style={[styles.info, { borderColor: palette.info }]}>
              <Text style={{ color: palette.textPrimary }}>{t.messages.postsToBill}</Text>
            </View>
            <View>
              <DateTimeInput
                label={t.labels.billDueDate}
                value={dueDate || null}
                minDate={certificateDate || null}
                clearLabel={dictionary.processApproval.clearDate}
                error={errors.due_date?.message}
                onChange={(value) => setValue('due_date', value ?? '', { shouldDirty: true })}
              />
            </View>
            <View>
              <LineTextField
                label={t.labels.supplierReference}
                value={supplierReference ?? ''}
                maxLength={20}
                error={errors.supplier_reference?.message}
                onChange={(text) => setValue('supplier_reference', text, { shouldDirty: true })}
              />
            </View>
          </>
        ) : null}

        {/* ---------- summary ---------- */}
        <View
          style={[styles.summary, { borderColor: palette.divider, backgroundColor: palette.paper }]}
        >
          <Text variant="titleMedium" style={[styles.center, { color: palette.textPrimary }]}>
            {t.labels.summary}
          </Text>
          <Divider />
          <SummaryLine label={t.labels.grossAmount} value={grossAmount} />
          {adjustments.length > 0 ? (
            <SummaryLine
              label={t.labels.netAdjustments}
              value={netAdjustments}
              color={netAdjustments < 0 ? palette.error : palette.success}
            />
          ) : null}
          <SummaryLine label={t.labels.subtotal} value={subtotal} bold />
          <View style={styles.summaryLine}>
            <Checkbox.Item
              label={format(t.labels.vat, { percentage: organizationVatPercentage })}
              status={vatPercentage > 0 ? 'checked' : 'unchecked'}
              position="trailing"
              style={styles.checkbox}
              labelStyle={{ color: palette.textSecondary }}
              onPress={toggleVat}
            />
            <Text style={[styles.amount, { color: palette.textPrimary }]}>
              {atLeastTwoDecimals(vatAmount)}
            </Text>
          </View>
          <SummaryLine
            label={t.labels.grandTotal}
            value={grandTotal}
            bold
            large
            color={palette.primary}
          />
        </View>

        {/* ---------- lines ---------- */}
        <SegmentedButtons
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as Tab)}
          buttons={[
            { value: 'tasks', label: t.tabs.certifiedTasks },
            { value: 'adjustments', label: t.tabs.adjustments },
          ]}
        />

        {/* Both tabs stay mounted (the closed one hidden), so a line typed on either tab is
            kept for "Add & Submit". */}
        <View style={activeTab === 'tasks' ? styles.tabPane : styles.hidden}>
          <CertifiedTasksItemForm
            key={`tasks-form-${tasksFormKey}`}
            ref={(form) => trackForm(taskForms.current, 'add', form)}
            subcontractId={subcontractId}
            certificateDate={certificateDate}
            onSubmitLine={(line) => {
              updateTasks((current) => [...current, line]);
              setTasksFormKey((key) => key + 1);
            }}
          />
          {taskLines.map((line, index) => (
            <CertifiedTasksItemRow
              key={lineKey(line)}
              taskItem={line}
              index={index}
              vatPercentage={vatPercentage}
              subcontractId={subcontractId}
              certificateDate={certificateDate}
              formRef={(form) => trackForm(taskForms.current, `row-${index}`, form)}
              onReplace={(position, edited) => {
                updateTasks((current) =>
                  current.map((item, i) => (i === position ? edited : item))
                );
                // WEB-QUIRK: finishing a row edit re-keys the add form, which clears a line
                // typed there.
                setTasksFormKey((key) => key + 1);
              }}
              onRemove={(position) =>
                updateTasks((current) => current.filter((_, i) => i !== position))
              }
            />
          ))}
        </View>

        <View style={activeTab === 'adjustments' ? styles.tabPane : styles.hidden}>
          <CertifiedAdjustments
            key={`adjustments-form-${adjustmentsFormKey}`}
            ref={(form) => trackForm(adjustmentForms.current, 'add', form)}
            grossAmount={grossAmount}
            onSubmitLine={(line) => {
              updateAdjustments((current) => [...current, line]);
              setAdjustmentsFormKey((key) => key + 1);
            }}
          />
          {adjustments.map((adjustment, index) => (
            <CertifiedAdjustmentsRow
              // Keyed by the stored line: a percentage line's derived copy changes with the gross.
              key={lineKey(adjustmentLines[index])}
              adjustment={adjustment}
              index={index}
              grossAmount={grossAmount}
              formRef={(form) => trackForm(adjustmentForms.current, `row-${index}`, form)}
              onReplace={(position, edited) => {
                updateAdjustments((current) =>
                  current.map((item, i) => (i === position ? edited : item))
                );
                // WEB-QUIRK: finishing a row edit re-keys the add form, which clears a line
                // typed there.
                setAdjustmentsFormKey((key) => key + 1);
              }}
              onRemove={(position) =>
                updateAdjustments((current) => current.filter((_, i) => i !== position))
              }
            />
          ))}
        </View>

        {linesError && taskLines.length === 0 ? (
          <View style={[styles.alert, { borderColor: palette.error }]}>
            <Text style={{ color: palette.error }}>{linesError}</Text>
          </View>
        ) : null}
      </FullScreenDialog>

      {/* Web's "Unsaved Changes" dialog: a line form still holds input. */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <Dialog.Title>{t.titles.unsavedChanges}</Dialog.Title>
          <Dialog.Content>
            <Text>{t.messages.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.warningActions}>
            <Button onPress={() => setShowWarning(false)}>{t.buttons.cancel}</Button>
            <Button onPress={() => void addAndSubmit()}>{t.buttons.addAndSubmit}</Button>
            <Button onPress={submitWithoutAdding}>{t.buttons.submitWithoutAdding}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

type SummaryLineProps = {
  label: string;
  value: number;
  bold?: boolean;
  large?: boolean;
  color?: string;
};

function SummaryLine({ label, value, bold, large, color }: SummaryLineProps) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.summaryLine}>
      <Text
        variant={large ? 'titleMedium' : 'bodyMedium'}
        style={[{ color: palette.textSecondary }, bold && styles.bold]}
      >
        {label}
      </Text>
      <Text
        variant={large ? 'titleMedium' : 'bodyMedium'}
        style={[styles.amount, { color: color ?? palette.textPrimary }]}
      >
        {atLeastTwoDecimals(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  info: { borderWidth: 1, borderRadius: 10, padding: 12 },
  summary: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6 },
  center: { textAlign: 'center', fontFamily: fonts.semiBold },
  summaryLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  amount: { fontFamily: fonts.semiBold },
  bold: { fontFamily: fonts.bold },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  tabPane: { gap: 4 },
  hidden: { display: 'none' },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
  warningActions: { flexWrap: 'wrap' },
});
