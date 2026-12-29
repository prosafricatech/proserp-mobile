// Port of live-repo bioProduction/batches/dialogs/ActionDialog.tsx: FormDate (the date and
// time of an action), useBatchAction (runs an action, then refreshes everything the batch page
// shows) and ActionDialog, the dialog shell every batch action opens in.
//
// Web opens the dialog full screen below the lg breakpoint, which is every phone: FormDialog.
// Its help icon sits in the title on web; the app bar holds plain text, so it leads the content.
// Batch actions are online only: offline, the request fails at once and says so.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React from 'react';
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
  type UseFormSetError,
} from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { Batch } from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { batchActionKeys } from '../../bioQueries';
import InfoHint from '../../shared/InfoHint';
import { nowStamp } from '../../shared/dateTime';

const common = dictionary.bioProduction.common;

const BIO_FORMAT = 'YYYY-MM-DD HH:mm:ss';

/**
 * Web's picker greys out the times after now and before minDate. The mobile picker limits the
 * day only, so a time outside that range is brought back to the nearest one allowed.
 */
const withinRange = (iso: string, minDate?: string | null) => {
  let value = dayjs(iso);
  const now = dayjs();

  if (value.isAfter(now)) value = now;
  if (minDate && value.isBefore(dayjs(minDate))) value = dayjs(minDate);

  return value.format(BIO_FORMAT);
};

/**
 * The date and time picker bound to a react-hook-form field as a 'YYYY-MM-DD HH:mm:ss' string.
 * It cannot be set later than now.
 */
export function FormDate<T extends FieldValues>({
  control,
  name,
  label,
  minDate,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  minDate?: string | null;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <DateTimeInput
          label={label}
          value={field.value || null}
          minDate={minDate}
          maxDate={nowStamp()}
          error={fieldState.error?.message}
          onChange={(iso) => field.onChange(iso ? withinRange(iso, minDate) : '')}
        />
      )}
    />
  );
}

/** Shows the server's validation messages under the form fields they name. */
export const showFieldErrors =
  <T extends FieldValues>(setError: UseFormSetError<T>) =>
  (errors: Record<string, string>) =>
    Object.entries(errors).forEach(([field, message]) =>
      setError(field as Path<T>, { type: 'server', message })
    );

/** What every batch dialog is given. Dialogs mount when opened, so each starts from the batch. */
export type BatchDialogProps = {
  batch: Batch;
  onClose: () => void;
  /** The page's notice (web success snackbar). */
  onNotice: (message: string) => void;
};

/**
 * A field with its help icon beside it (web Stack of the field and an InfoHint), or with another
 * icon button given as `side` (the weight check).
 */
export function HintRow({
  hint,
  side,
  children,
}: {
  hint?: string;
  side?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.hintRow}>
      <View style={styles.hintField}>{children}</View>
      <View style={styles.hintIcon}>{hint ? <InfoHint text={hint} /> : side}</View>
    </View>
  );
}

type BatchActionOptions = {
  /** Closes the dialog: only once the action has been saved. */
  onDone: () => void;
  /** The page's notice (web success snackbar), told the server's message. */
  onNotice: (message: string) => void;
  onFieldErrors?: (errors: Record<string, string>) => void;
};

/** Runs a batch action, then refreshes everything the batch page shows (batchActionKeys). */
export function useBatchAction<TVars>(
  batchId: number,
  mutationFn: (vars: TVars) => Promise<{ message: string }>,
  { onDone, onNotice, onFieldErrors }: BatchActionOptions
) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      onDone();
      onNotice(data.message);
      batchActionKeys(organizationId, batchId).forEach((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      );
    },
    // Web shows the error in a snackbar; mobile shows it in the dialog, which stays open, and
    // puts validation messages under their fields as well.
    onError: (error) => onFieldErrors?.(getFieldErrors(error)),
  });
}

type ActionDialogProps = {
  title: string;
  help?: string;
  submitLabel?: string;
  loading?: boolean;
  disableSubmit?: boolean;
  /** The failed request, shown in the dialog (web error snackbar). */
  error?: unknown;
  onErrorDismiss?: () => void;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
};

export default function ActionDialog({
  title,
  help,
  submitLabel,
  loading,
  disableSubmit,
  error,
  onErrorDismiss,
  onClose,
  onSubmit,
  children,
}: ActionDialogProps) {
  return (
    <FormDialog
      title={title}
      cancelLabel={common.cancel}
      submitLabel={submitLabel ?? common.submit}
      submitting={loading}
      submitDisabled={disableSubmit}
      errorMessage={error ? getErrorMessage(error) : undefined}
      onErrorDismiss={onErrorDismiss}
      onDismiss={onClose}
      onSubmit={onSubmit}
    >
      {help ? (
        <View style={styles.help}>
          <InfoHint text={help} />
        </View>
      ) : null}
      <View style={styles.fields}>{children}</View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  help: { alignItems: 'flex-end', marginTop: -8 },
  fields: { gap: 12 },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  hintField: { flex: 1 },
  // Lines the icon up with the input under its label.
  hintIcon: { marginTop: 22 },
});
