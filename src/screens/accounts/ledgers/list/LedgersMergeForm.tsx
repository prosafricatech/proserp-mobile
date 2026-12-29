import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  ledgersApi,
  type LedgerMergePayload,
  type LedgerOption,
} from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import LedgerSelect, { useLedgerSelectOptions } from '../../../../components/form/LedgerSelect';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import MultiSelect from '../../../../components/form/MultiSelect';
import { invalidateLedgerQueries } from '../ledgerQueries';

const m = dictionary.accounts.forms.ledgers.merge;

type Errors = { remaining?: string; dissolved?: string };

type Props = {
  // Web toggleOpen(false).
  onClose: () => void;
  // Web success snackbar; the caller shows it because this dialog closes.
  onNotice?: (message: string) => void;
};

// Port of live-repo accounts/ledgers/list/LedgersMergeForm.tsx: pick the ledger to keep and the
// ledgers of the same group to dissolve into it. Merging cannot be undone, so the first Merge
// asks the user to type the kept ledger's name; when the backend answers 409 (stakeholder
// ledgers would be reassigned) its message is added and the name must be typed again.
export default function LedgersMergeForm({ onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const { ledgers, isLoading } = useLedgerSelectOptions();

  // ===== Selection (web useForm values + selected ledgers) =====
  const [remainLedger, setRemainLedger] = useState<LedgerOption | null>(null);
  // Undefined until a ledger to remain is picked (web has no default), then a list.
  const [dissolvedIds, setDissolvedIds] = useState<number[] | undefined>(undefined);
  const [errors, setErrors] = useState<Errors>({});
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');

  // ===== Confirmation =====
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const resetConfirmation = () => {
    setConfirmation(null);
    setConfirming(false);
    setConfirmText('');
  };
  const expectedConfirmText = remainLedger?.name ?? '';
  const confirmTextMatches = confirmText.trim() === expectedConfirmText;

  // Web: only ledgers of the kept ledger's group, without the kept ledger itself.
  const dissolveOptions = useMemo(
    () =>
      (remainLedger
        ? ledgers.filter(
            (ledger) =>
              ledger.id !== remainLedger.id &&
              ledger.ledger_group_id === remainLedger.ledger_group_id
          )
        : ledgers
      ).map((ledger) => ({ value: ledger.id, label: ledger.name })),
    [ledgers, remainLedger]
  );
  const dissolvedNames = (dissolvedIds ?? [])
    .map((id) => ledgers.find((ledger) => ledger.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  // ===== Merge =====
  const mergeLedgers = useMutation({
    mutationFn: (payload: LedgerMergePayload) => ledgersApi.merge(payload),
    onSuccess: (data) => {
      onClose();
      if (data?.message) onNotice?.(data.message);
      invalidateLedgerQueries(queryClient, organizationId);
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 400) {
        const messages = Object.values(getFieldErrors(error));
        setServerErrors(messages);
        // Web shows nothing when a 400 carries no validation errors; mobile shows its message.
        if (!messages.length) setNotice(getErrorMessage(error));
        resetConfirmation();
      } else if (
        isAxiosError(error) &&
        error.response?.status === 409 &&
        (error.response.data as { requires_confirmation?: boolean })?.requires_confirmation
      ) {
        // Stakeholder ledgers being merged into a ledger of other stakeholders.
        setConfirmation((error.response.data as { message?: string }).message ?? '');
        // Type it again, now that the consequences are spelled out.
        setConfirmText('');
      } else {
        // Web reports only errors that came with a response; mobile also reports a failed
        // connection.
        setNotice(getErrorMessage(error));
      }
    },
  });

  // Web yup: remaining required; dissolved required (undefined) and then at least one.
  const onSubmit = () => {
    const found: Errors = {};
    if (!remainLedger) found.remaining = m.errors.validation.selectRemaining;
    if (dissolvedIds === undefined) found.dissolved = m.errors.validation.selectDissolve;
    else if (dissolvedIds.length < 1) found.dissolved = m.errors.validation.selectAtLeastOne;
    setErrors(found);
    if (found.remaining || found.dissolved || !remainLedger || !dissolvedIds) return;

    if (!confirming) {
      setConfirming(true);
      return;
    }
    if (!confirmTextMatches) return;
    const payload: LedgerMergePayload = {
      remaining_ledger_id: remainLedger.id,
      dissolved_ledgers_ids: dissolvedIds,
    };
    mergeLedgers.mutate(
      confirmation !== null ? { ...payload, confirm_stakeholder_reassignment: true } : payload
    );
  };

  return (
    <FullScreenDialog
      title={m.title}
      closeLabel={m.buttons.cancel}
      onDismiss={onClose}
      dismissable={!mergeLedgers.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={mergeLedgers.isPending}>
            {m.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            buttonColor={confirming ? palette.error : undefined}
            loading={mergeLedgers.isPending}
            disabled={mergeLedgers.isPending || (confirming && !confirmTextMatches)}
            onPress={onSubmit}
          >
            {confirming ? m.buttons.confirmAndMerge : m.buttons.merge}
          </Button>
        </>
      }
    >
      <View>
        <LedgerSelect
          label={m.labels.ledgerToRemain}
          value={remainLedger?.id}
          error={errors.remaining}
          onChange={(ledger) => {
            // WEB-QUIRK: clearing the ledger to remain is ignored.
            if (!ledger) return;
            setDissolvedIds([]);
            setServerErrors([]);
            resetConfirmation();
            setErrors((current) => ({ ...current, remaining: undefined }));
            setRemainLedger(ledger);
          }}
        />
      </View>

      <View>
        <MultiSelect
          label={m.labels.ledgersToDissolve}
          options={dissolveOptions}
          value={dissolvedIds ?? []}
          loading={isLoading}
          onChange={(ids) => {
            setServerErrors([]);
            resetConfirmation();
            setErrors((current) => ({ ...current, dissolved: undefined }));
            setDissolvedIds(ids);
          }}
        />
        {errors.dissolved ? <HelperText type="error">{errors.dissolved}</HelperText> : null}
      </View>

      {serverErrors.map((message, index) => (
        <Text key={index} style={[styles.serverError, { color: palette.error }]}>
          {message}
        </Text>
      ))}

      {confirming ? (
        <>
          <View style={[styles.alert, { borderColor: palette.error }]}>
            <Text style={[styles.alertTitle, { color: palette.error }]}>
              {m.alert.cannotBeUndone}
            </Text>
            <Text style={{ color: palette.textPrimary }}>
              {format(m.alert.willBeMerged, {
                ledgers: dissolvedNames,
                target: expectedConfirmText,
              })}
            </Text>
            {confirmation !== null ? (
              <Text style={[styles.confirmation, { color: palette.textPrimary }]}>
                {confirmation}
              </Text>
            ) : null}
          </View>
          {/* Web blocks paste, drop and the context menu so the name has to be typed. */}
          <TextInput
            mode="outlined"
            autoFocus
            label={format(m.labels.typeToConfirm, { name: expectedConfirmText })}
            value={confirmText}
            onChangeText={setConfirmText}
            contextMenuHidden
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            outlineColor={palette.error}
            activeOutlineColor={palette.error}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
          />
        </>
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  serverError: { textAlign: 'center' },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  alertTitle: { fontFamily: fonts.semiBold, fontSize: 15 },
  confirmation: { marginTop: 8, fontSize: 13 },
});
