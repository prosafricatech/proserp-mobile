// Port of live-repo fuelStation/shifts/SaleShiftForm/SaleShiftForm.jsx (with its tabs, cashier
// accordion, prices and summary): the sales shift form for a new shift, or for `shift` (the
// GET /fuel-stations/sales-shifts/{id} detail the list's Edit loads first, like web EditShift).
// Web reads the station from StationFormContext; here it is the `station` prop.
// The caller mounts it while open.
//
// As on web: the team, start and end come first; the rest shows once they are set, unless a
// shift already exists for that period (new shifts) or the shift is past and the user may not
// backdate. Four tabs follow: Cashiers Records, Payments Received, Dipping and Shift Summary.
// The form saves itself on the server a minute after the first change (useShiftAutosave); Hold
// saves it after a confirmation; Close Shift (Summary tab, FUEL_SALES_SHIFTS_CLOSE) closes it.
// Web's Cancel button is the app bar's close button.
//
// Mobile (decision D3): the form also keeps a draft on the device (useFormDraft). Offline the
// server autosave waits, Hold and Close Shift are disabled, and a draft restored or started
// offline is checked against the server before its first save (useShiftServerData.recheck).

import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Resolver, useForm, useFormState, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { salesShiftsApi } from '../../../../api/modules/fuelStations/salesShifts/services';
import type {
  FuelStation,
  SalesShiftDetail,
  SalesShiftSaveResponse,
  StationShiftsParams,
} from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import DraftRestoreDialog from '../../../../components/offline/DraftRestoreDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useIsOnline } from '../../../../lib/offline/connectivity';
import { useFormDraft } from '../../../../lib/offline/formDraft';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { fuelKeys } from '../../fuelQueries';
import CashierAccordion from './CashierAccordion';
import TabChips from './fields/TabChips';
import FuelPrices from './FuelPrices';
import {
  cashiersWithoutPumpsMessage,
  closeShiftMessage,
  invalidSubmitMessage,
  missingPricesMessage,
  voucherQuantityMessage,
} from './shiftChecks';
import {
  buildShiftPayload,
  shiftDefaultValues,
  type ShiftFormValues,
  shiftSchema,
  syncPaymentIds,
  syncVoucherIds,
} from './shiftForm';
import { type ShiftFormContextValue, ShiftFormProvider, useShiftForm } from './ShiftFormContext';
import {
  AlreadyExistsDialog,
  HoldDialog,
  RecheckDialog,
  UnsavedPaymentDialog,
} from './ShiftFormDialogs';
import { ShiftCashiersSelect, ShiftPeriodFields } from './ShiftHeaderFields';
import ShiftSummary from './ShiftSummary';
import Dipping from './tabs/Dipping';
import PaymentsReceivedTab, { type PaymentsReceivedHandle } from './tabs/PaymentsReceivedTab';
import { useShiftAutosave } from './useShiftAutosave';
import { useShiftServerData } from './useShiftServerData';

const t = dictionary.fuelStations.shifts;

const resolver = yupResolver(shiftSchema) as unknown as Resolver<ShiftFormValues>;

type SubmitType = ShiftFormValues['submit_type'];

/** The team and period a save is for. */
const periodOf = (
  teamId: number | null | undefined,
  start: string | null | undefined,
  end: string | null | undefined
) => JSON.stringify([teamId ?? null, start ?? null, end ?? null]);

const TABS = [t.tabs.cashiersRecords, t.tabs.paymentsReceived, t.tabs.dipping, t.tabs.shiftSummary];
const SUMMARY_TAB = 3;

export type SaleShiftFormProps = {
  station: FuelStation;
  shift?: SalesShiftDetail;
  onClose: () => void;
  /**
   * Shows the save message once the form has closed (web's snackbar outlives its dialog). Without
   * it the message is not shown.
   */
  onNotice?: (message: string) => void;
};

export default function SaleShiftForm({ station, shift, onClose, onNotice }: SaleShiftFormProps) {
  // The shift being edited: the one given, or the existing shift the user opens after the server
  // said the period already has one (mobile).
  const [openedShift, setOpenedShift] = useState(shift);

  return (
    <ShiftFormBody
      key={openedShift?.id ?? 'new'}
      station={station}
      shift={openedShift}
      onClose={onClose}
      onNotice={onNotice}
      onOpenShift={setOpenedShift}
    />
  );
}

/** Web's Cashiers Records tab: one card per cashier, or the hint to pick cashiers. */
function CashiersRecords() {
  const { palette } = useAppTheme();
  const { form } = useShiftForm();
  const cashiers = useWatch({ control: form.control, name: 'cashiers' }) ?? [];
  const { errors } = useFormState({ control: form.control, name: 'cashiers' });

  if (cashiers.length === 0) {
    const message = errors.cashiers?.message;
    return (
      <Text style={[styles.centered, { color: message ? palette.error : palette.textPrimary }]}>
        {message || t.messages.selectCashiersAbove}
      </Text>
    );
  }

  return (
    <View style={styles.cashiers}>
      {cashiers.map((cashier, index) => (
        <CashierAccordion key={cashier.id} index={index} />
      ))}
    </View>
  );
}

type BodyProps = Omit<SaleShiftFormProps, 'shift'> & {
  shift?: SalesShiftDetail;
  onOpenShift: (shift: SalesShiftDetail) => void;
};

function ShiftFormBody({ station, shift, onClose, onNotice, onOpenShift }: BodyProps) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();

  // ---------- Form (web getDefaultValues and validationSchema) ----------

  const [defaultValues] = useState(() => shiftDefaultValues(shift));
  const form = useForm<ShiftFormValues>({ resolver, defaultValues });
  const { control, getValues, handleSubmit, setValue } = form;
  const formId = useWatch({ control, name: 'id' });
  const teamId = useWatch({ control, name: 'sales_outlet_shift_id' });
  const shiftStart = useWatch({ control, name: 'shift_start' });
  const shiftEnd = useWatch({ control, name: 'shift_end' });

  // ---------- Screen state ----------

  const [activeTab, setActiveTab] = useState(0);
  // Tabs stay mounted once opened, so a line typed in one survives a visit to another.
  const [visitedTabs, setVisitedTabs] = useState<number[]>([0]);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingCount, setSavingCount] = useState(0);
  const [holdOpen, setHoldOpen] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState<SubmitType | null>(null);
  const [existsMessage, setExistsMessage] = useState<string | null>(null);
  const [openingExisting, setOpeningExisting] = useState(false);
  const [recheckLines, setRecheckLines] = useState<string[] | null>(null);
  // The period the server said already has a shift: the autosave waits until another is picked.
  const [refusedPeriod, setRefusedPeriod] = useState<string | null>(null);
  const [contentKey, setContentKey] = useState(0);
  const paymentsRef = useRef<PaymentsReceivedHandle>(null);
  const applyingLines = useRef(false);
  // Hold or Close Shift on its way: a second press before the screen re-renders does nothing.
  const submitting = useRef(false);
  const autosaveRun = useRef<Promise<boolean> | null>(null);
  const savedOnServer = useRef(false);

  const saving = savingCount > 0;
  const goToTab = (index: number) => {
    setActiveTab(index);
    setVisitedTabs((tabs) => (tabs.includes(index) ? tabs : [...tabs, index]));
  };

  // ---------- Device draft (mobile, decision D3) ----------

  // The id comes from the first server save of a new shift; the hook moves the draft then.
  const draft = useFormDraft({
    key: `salesShift:${station.id}:${formId ?? shift?.id ?? 'new'}`,
    form,
  });

  // ---------- Server reads (previous shift, prices, duplicate heads-up) ----------

  const server = useShiftServerData({ form, station, shift });

  // ---------- Save (web handleSubmitForm) ----------

  const saveNow = async (data: ShiftFormValues, silent: boolean): Promise<boolean> => {
    // WEB-QUIRK: the missing-price message shows even during the silent autosave.
    const blocked =
      missingPricesMessage(data, station) ??
      (data.cashiers.length === 0 ? t.messages.addAtLeastOneCashier : null) ??
      (data.submit_type === 'close' ? closeShiftMessage(data.cashiers) : null) ??
      cashiersWithoutPumpsMessage(data.cashiers);
    if (blocked) {
      setNotice(blocked);
      return false;
    }
    const voucherMessage = voucherQuantityMessage(data.cashiers, station);
    if (voucherMessage) {
      if (!silent) setNotice(voucherMessage);
      return false;
    }

    setSavingCount((count) => count + 1);
    try {
      // Mobile: a restored draft, or a new shift filled offline, is checked against the server
      // before it is sent.
      if (server.needsRecheck()) {
        const result = await server.recheck();
        if (result.status === 'failed') {
          if (!silent) setNotice(t.mobile.recheckFailed);
          return false;
        }
        if (result.status === 'changed') {
          setRecheckLines(result.lines);
          return false;
        }
      }

      const isUpdate = !!data.id || !!shift?.id;
      const payload = buildShiftPayload(data, station, data.submit_type);
      let response: SalesShiftSaveResponse;
      try {
        if (isUpdate) {
          response = await salesShiftsApi.update({
            ...payload,
            id: (data.id ?? shift?.id) as number,
          });
        } else {
          response = await salesShiftsApi.add(payload);
          // Web: the first save's id makes the next saves updates.
          if (response?.id) setValue('id', response.id);
        }
      } catch (error) {
        const serverMessage = isAxiosError(error)
          ? (error.response?.data as { message?: unknown } | undefined)?.message
          : undefined;
        const isDuplicate =
          !isUpdate &&
          isAxiosError(error) &&
          error.response?.status === 422 &&
          /already exists/i.test(typeof serverMessage === 'string' ? serverMessage : '');
        if (isDuplicate) {
          // Web shows this one even during the autosave and keeps it on screen. Mobile also stops
          // the autosave for that period and offers to open the shift that exists.
          setRefusedPeriod(periodOf(data.sales_outlet_shift_id, data.shift_start, data.shift_end));
          setExistsMessage(getErrorMessage(error, t.messages.errorSavingShift));
        } else if (!silent) {
          setNotice(getErrorMessage(error, t.messages.errorSavingShift));
        }
        return false;
      }

      savedOnServer.current = true;
      // Web invalidates ['salesShifts'] after every save, the autosave included.
      void queryClient.invalidateQueries({ queryKey: fuelKeys.salesShifts.list(organizationId) });
      void queryClient.invalidateQueries({
        queryKey: fuelKeys.salesShifts.duplicates(organizationId),
      });

      // Web syncFuelVoucherIdsFromResponse / syncPaymentsReceivedIdsFromResponse.
      const cashiers = syncVoucherIds(getValues('cashiers'), response);
      if (cashiers) setValue('cashiers', cashiers);
      const payments = syncPaymentIds(getValues('payments_received'), response);
      if (payments) setValue('payments_received', payments);

      if (!silent) {
        await draft.clear();
        void queryClient.invalidateQueries({
          queryKey: fuelKeys.salesShifts.detail(organizationId, getValues('id') ?? shift?.id),
        });
        onNotice?.(response?.message?.trim() ? response.message : t.messages.savedSuccessfully);
        onClose();
      }
      return true;
    } finally {
      setSavingCount((count) => count - 1);
    }
  };

  // The autosave's save; Hold and Close Shift wait for it (see saveForUser).
  const saveSilently = (values: ShiftFormValues) => {
    const run = saveNow(values, true);
    autosaveRun.current = run;
    void run
      .finally(() => {
        if (autosaveRun.current === run) autosaveRun.current = null;
      })
      .catch(() => undefined);
    return run;
  };

  // Hold or Close Shift. Pressed while an autosave is on its way, they wait for it and send the
  // form with the ids it brought back, so the shift and its vouchers are not created twice.
  const saveForUser = async (values: ShiftFormValues) => {
    let data = values;
    if (autosaveRun.current) {
      await autosaveRun.current;
      data = { ...getValues(), submit_type: values.submit_type };
    }
    await saveNow(data, false);
  };

  // ---------- Autosave (web, one minute after the first change) ----------

  const autosave = useShiftAutosave({
    form,
    paused: !isOnline || refusedPeriod === periodOf(teamId, shiftStart, shiftEnd),
    save: saveSilently,
  });

  // Every change the user makes: web's autosave countdown, and the device draft.
  const latest = useRef({ autosave, draft, server, isOnline });
  useEffect(() => {
    latest.current = { autosave, draft, server, isOnline };
  });
  const markChanged = useCallback(() => {
    const current = latest.current;
    current.autosave.markInteraction();
    current.autosave.markChange();
    current.draft.save();
    if (!current.isOnline) current.server.markOfflineChange();
  }, []);

  const contextValue = useMemo<ShiftFormContextValue>(
    () => ({
      form,
      station,
      markChanged,
      lastClosingReadings: server.lastClosingReadings,
      notify: setNotice,
    }),
    [form, markChanged, server.lastClosingReadings, station]
  );

  // ---------- Hold and Close Shift ----------

  const submit = async (submitType: SubmitType) => {
    // `saving` is set only after the async validation, so two quick presses would both pass it
    // and create the shift twice.
    if (submitting.current) return;
    submitting.current = true;
    try {
      // Web: both clear the autosave countdown first.
      autosave.resetTracking();
      setValue('submit_type', submitType);
      await handleSubmit(
        (values) => saveForUser({ ...values, submit_type: submitType }),
        // Web handleInvalidSubmit.
        () => {
          setNotice(invalidSubmitMessage(getValues(), station));
          goToTab(0);
        }
      )();
    } finally {
      submitting.current = false;
    }
  };

  // Deviation (user decision, 2026-12-23): web ignores a payment received that was typed but not
  // added; mobile asks, and "Add and Submit" adds it before saving.
  const requestSubmit = (submitType: SubmitType) => {
    if (paymentsRef.current?.hasUnaddedLine()) setPendingSubmit(submitType);
    else void submit(submitType);
  };

  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (!pendingSubmit || applyingLines.current) return;
    const submitType = pendingSubmit;
    setPendingSubmit(null);
    applyingLines.current = true;
    try {
      const applied = (await paymentsRef.current?.applyUnaddedLines()) ?? true;
      // An invalid payment shows its errors on the Payments Received tab.
      if (applied) await submit(submitType);
      else goToTab(1);
    } finally {
      applyingLines.current = false;
    }
  };

  // ---------- Draft restore and the existing shift ----------

  const restoreDraft = () => {
    draft.restore();
    server.markRestored();
    setContentKey((key) => key + 1);
  };

  // Like the list's Edit: the form opened on that shift shows web's past-shift message instead
  // of its fields when the user may not edit it (see pastShiftBlocked).
  const openExistingShift = async () => {
    const values = getValues();
    const params: StationShiftsParams = {
      stationId: station.id,
      sales_outlet_shift_id: values.sales_outlet_shift_id ?? undefined,
      status: 'All',
      from: values.shift_start,
      to: values.shift_end,
      limit: 1,
    };
    setOpeningExisting(true);
    try {
      const page = await queryClient.fetchQuery({
        queryKey: fuelKeys.salesShifts.duplicates(organizationId, params),
        queryFn: () => salesShiftsApi.list(params),
        staleTime: 0,
      });
      const existing = page?.data?.[0];
      if (!existing) {
        setExistsMessage(null);
        setNotice(t.mobile.existingShiftNotFound);
        return;
      }
      const detail = await queryClient.fetchQuery({
        queryKey: fuelKeys.salesShifts.detail(organizationId, existing.id),
        queryFn: () => salesShiftsApi.show(existing.id),
        staleTime: 0,
      });
      setExistsMessage(null);
      // The new shift is given up for the one that exists: drop its device draft, or the next
      // "new shift" here would offer it again and run into the same refusal.
      await draft.clear();
      onOpenShift(detail);
    } catch (error) {
      setNotice(getErrorMessage(error, t.mobile.existingShiftNotFound));
    } finally {
      setOpeningExisting(false);
    }
  };

  const close = () => {
    // Mobile: after autosaves, the shift's View reads it fresh.
    if (savedOnServer.current) {
      void queryClient.invalidateQueries({
        queryKey: fuelKeys.salesShifts.detail(organizationId, getValues('id')),
      });
    }
    onClose();
  };

  // ---------- What shows ----------

  const canClose = checkOrganizationPermission([PERMISSIONS.FUEL_SALES_SHIFTS_CLOSE]);
  const canBackdate = checkOrganizationPermission([PERMISSIONS.FUEL_SALES_SHIFTS_BACKDATE]);
  const hasValidShiftPeriod = !!teamId && !!shiftStart && !!shiftEnd;
  // Web: a shift that did not end today needs FUEL_SALES_SHIFTS_BACKDATE (the server agrees).
  const pastShiftBlocked =
    !!shift?.id &&
    !!shift.shift_end &&
    !dayjs(shift.shift_end).isSame(dayjs(), 'day') &&
    !canBackdate;
  // Mobile (D3): offline, a new shift needs the previous shift and the prices saved on the
  // device; a shift being edited has its own prices and openings.
  const unavailableOffline = !shift?.id && server.unavailableOffline;
  const showFormBody =
    hasValidShiftPeriod && !server.duplicateWarning && !pastShiftBlocked && !unavailableOffline;

  const offlineText = draft.savedAt
    ? format(dictionary.offline.draft.savedOnDevice, {
        time: dayjs(draft.savedAt).format('DD MMM YYYY HH:mm'),
      })
    : dictionary.offline.status.offline;

  const tabStyle = (index: number) => (activeTab === index ? null : styles.hidden);

  const footer = showFormBody ? (
    <>
      {activeTab > 0 ? (
        <Button mode="outlined" icon="chevron-left" onPress={() => goToTab(activeTab - 1)}>
          {t.buttons.previous}
        </Button>
      ) : null}
      {activeTab < SUMMARY_TAB ? (
        <Button
          mode="outlined"
          icon="chevron-right"
          contentStyle={styles.iconAfter}
          onPress={() => goToTab(activeTab + 1)}
        >
          {t.buttons.next}
        </Button>
      ) : null}
      <Button
        mode="contained"
        loading={saving}
        disabled={saving || !isOnline}
        onPress={() => setHoldOpen(true)}
      >
        {t.buttons.hold}
      </Button>
      {activeTab === SUMMARY_TAB && canClose ? (
        <Button
          mode="contained"
          buttonColor={palette.success}
          loading={saving}
          disabled={saving || !isOnline}
          onPress={() => requestSubmit('close')}
        >
          {t.buttons.closeShift}
        </Button>
      ) : null}
    </>
  ) : undefined;

  // The provider sits inside the dialog: the dialog renders in the app's Portal host, outside
  // this component's tree (the brief's Portal rule).
  return (
    <FullScreenDialog
      title={shift ? format(t.titles.edit, { shiftNo: shift.shiftNo }) : t.titles.new}
      closeLabel={t.buttons.cancel}
      onDismiss={close}
      notice={notice ?? undefined}
      onNoticeDismiss={() => setNotice(null)}
      header={
        showFormBody ? (
          <View style={[styles.header, { borderColor: palette.divider }]}>
            <TabChips tabs={TABS} active={activeTab} onChange={goToTab} />
          </View>
        ) : undefined
      }
      footer={footer}
    >
      <ShiftFormProvider value={contextValue}>
        <View key={contentKey} style={styles.content}>
          {!isOnline ? <InlineAlert severity="info">{offlineText}</InlineAlert> : null}

          <ShiftPeriodFields />

          {server.duplicateWarning ? (
            <Text style={{ color: palette.error }}>{t.messages.shiftAlreadyExists}</Text>
          ) : pastShiftBlocked ? (
            <Text style={{ color: palette.error }}>
              {format(t.messages.pastShiftBlocked, {
                date: dayjs(shift?.shift_end).format('DD MMM YYYY'),
              })}
            </Text>
          ) : !hasValidShiftPeriod ? (
            <Text style={{ color: palette.textSecondary }}>{t.messages.selectShiftAndStart}</Text>
          ) : unavailableOffline ? (
            <InlineAlert severity="warning">{dictionary.offline.notAvailableOffline}</InlineAlert>
          ) : null}

          {showFormBody ? (
            <>
              <ShiftCashiersSelect isEdit={!!shift?.id} />
              <FuelPrices />
              <View style={[styles.divider, { backgroundColor: palette.divider }]} />

              {visitedTabs.includes(0) ? (
                <View style={tabStyle(0)}>
                  <CashiersRecords />
                </View>
              ) : null}
              {visitedTabs.includes(1) ? (
                <View style={tabStyle(1)}>
                  <PaymentsReceivedTab ref={paymentsRef} />
                </View>
              ) : null}
              {visitedTabs.includes(2) ? (
                <View style={tabStyle(2)}>
                  <Dipping shift={shift} openingLocked={server.openingDippingLocked} />
                </View>
              ) : null}
              {visitedTabs.includes(SUMMARY_TAB) ? (
                <View style={tabStyle(SUMMARY_TAB)}>
                  <ShiftSummary />
                </View>
              ) : null}
            </>
          ) : null}
        </View>

        <DraftRestoreDialog
          draft={draft.draft}
          onRestore={restoreDraft}
          onDiscard={() => void draft.discard()}
        />
        <HoldDialog
          visible={holdOpen}
          saving={saving}
          disabled={!isOnline || !showFormBody}
          onCancel={() => setHoldOpen(false)}
          onConfirm={() => {
            setHoldOpen(false);
            requestSubmit('suspend');
          }}
        />
        <UnsavedPaymentDialog
          visible={!!pendingSubmit}
          onAddAndSubmit={() => void addAndSubmit()}
          onSubmitWithoutAdd={() => {
            const submitType = pendingSubmit;
            setPendingSubmit(null);
            if (submitType) void submit(submitType);
          }}
          onCancel={() => setPendingSubmit(null)}
        />
        <AlreadyExistsDialog
          message={existsMessage}
          opening={openingExisting}
          onOpen={() => void openExistingShift()}
          onClose={() => setExistsMessage(null)}
        />
        <RecheckDialog
          lines={recheckLines}
          onClose={() => {
            setRecheckLines(null);
            // The save stopped to show the differences; count the form as changed again so the
            // autosave sends it (Hold and Close Shift are pressed again by the user).
            markChanged();
          }}
        />
      </ShiftFormProvider>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  content: { gap: 12 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  cashiers: { gap: 8 },
  centered: { textAlign: 'center', paddingVertical: 24 },
  hidden: { display: 'none' },
  iconAfter: { flexDirection: 'row-reverse' },
});
