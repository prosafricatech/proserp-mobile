// Port of live-repo assets/depreciationRuns/NewDepreciationRunDialogContent.tsx: choose the period
// (this month by default) and a narration, Preview what the period would charge (the categories
// missing a GL mapping, the charge per category and cost center, the journals to be posted), then
// Post Run. Post stays disabled until a preview with lines and no missing mapping is on screen,
// as web. The preview is asked on demand like web's (a request, not a cached query). Changing the
// period clears it; the narration does not.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  depreciationRunsApi,
  type DepreciationPreview,
} from '../../../api/modules/assets/depreciationRuns/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import InlineAlert from '../../../components/common/InlineAlert';
import MonthInput from '../../../components/form/MonthInput';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { assetKeys } from '../assetQueries';
import { dayToMonth, fmt, monthToDay, sumAmounts } from './depreciationRunFormat';
import {
  FieldHelper,
  JournalCard,
  LabeledInput,
  OutlinedCard,
  SectionTitle,
  TotalBox,
} from './DepreciationRunParts';

const t = dictionary.assets.depreciationRuns;
const f = t.form;

type Props = {
  onClose: () => void;
  // The success message, shown by the list once the form has closed.
  onPosted: (message: string) => void;
};

export default function NewDepreciationRunForm({ onClose, onPosted }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // Web: the month field's value, YYYY-MM.
  const [period, setPeriod] = useState(() => dayjs().format('YYYY-MM'));
  const [narration, setNarration] = useState('');
  // The preview with the period it was asked for.
  const [preview, setPreview] = useState<{ period: string; data: DepreciationPreview } | null>(
    null
  );
  // Mobile: the server's validation messages under the period and narration fields.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState('');

  const showError = (error: unknown) => {
    setFieldErrors(getFieldErrors(error));
    setErrorMessage(getErrorMessage(error, t.mobile.somethingWentWrong));
  };

  const clearError = (field: string) =>
    setFieldErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });

  // ---------- Preview (web previewRun) ----------
  const previewRun = useMutation({
    mutationFn: (requested: string) => depreciationRunsApi.preview(requested),
    onSuccess: (data, requested) => setPreview({ period: requested, data }),
    onError: showError,
  });

  // ---------- Post (web postRun) ----------
  const postRun = useMutation({
    mutationFn: () => depreciationRunsApi.post({ period, narration }),
    onSuccess: () => {
      onClose();
      // Web shows its own text here, not the server's message.
      onPosted(f.messages.postSuccess);
      // Web ['depreciationRuns'] and ['assets']: the assets' net book values change too.
      void queryClient.invalidateQueries({
        queryKey: assetKeys.depreciationRuns.list(organizationId),
      });
      void queryClient.invalidateQueries({ queryKey: assetKeys.register.list(organizationId) });
    },
    onError: showError,
  });

  // Deviation: a preview that answers after the period changed is not shown for the new period
  // (web would show it, and let Post send the new period).
  const shown = preview?.period === period ? preview.data : null;
  const hasMissingMappings = (shown?.missing_mappings?.length ?? 0) > 0;
  const canPost = !!shown && !hasMissingMappings && (shown.lines?.length ?? 0) > 0;

  return (
    <FormDialog
      title={f.title}
      cancelLabel={f.buttons.cancel}
      submitLabel={f.buttons.post}
      submitting={postRun.isPending}
      submitDisabled={!canPost}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => postRun.mutate()}
    >
      <View style={styles.body}>
        <View>
          <MonthInput
            label={f.labels.period}
            value={monthToDay(period)}
            onChange={(day) => {
              setPeriod(dayToMonth(day));
              setPreview(null);
              clearError('period');
            }}
            monthNames={t.mobile.months}
            cancelLabel={f.buttons.cancel}
          />
          <FieldHelper error={fieldErrors.period} />
        </View>

        <LabeledInput
          label={f.labels.narration}
          value={narration}
          error={fieldErrors.narration}
          onChangeText={(text) => {
            setNarration(text);
            clearError('narration');
          }}
        />

        <Button
          mode="outlined"
          loading={previewRun.isPending}
          disabled={previewRun.isPending}
          onPress={() => previewRun.mutate(period)}
          style={styles.previewButton}
          contentStyle={styles.buttonContent}
        >
          {f.buttons.preview}
        </Button>

        {shown ? <PreviewDetails preview={shown} hasMissingMappings={hasMissingMappings} /> : null}
      </View>
    </FormDialog>
  );
}

/** What the period would charge, as web's phone layout shows it. */
function PreviewDetails({
  preview,
  hasMissingMappings,
}: {
  preview: DepreciationPreview;
  hasMissingMappings: boolean;
}) {
  const { palette } = useAppTheme();
  const categories = preview.categories ?? [];
  const totalCharge = sumAmounts(categories, (category) => category.depreciation_amount);
  const categoryKey = (category: (typeof categories)[number]) =>
    `${category.product_category_id}-${category.cost_center_id ?? 'none'}`;

  return (
    <>
      <Divider />
      <Text
        variant="titleMedium"
        accessibilityRole="header"
        style={[styles.heading, { color: palette.textPrimary }]}
      >
        {f.preview.heading}
      </Text>

      {hasMissingMappings ? (
        <InlineAlert severity="warning">
          {`${f.preview.missingMappings} ${(preview.missing_mappings ?? []).join(', ')}`}
        </InlineAlert>
      ) : null}

      {!preview.lines?.length && !hasMissingMappings ? (
        <InlineAlert severity="info">{f.preview.noLines}</InlineAlert>
      ) : null}

      {categories.length > 0 ? (
        <>
          <TotalBox label={f.preview.totalCharge} amount={totalCharge} />

          <SectionTitle>{f.preview.categoryHeader}</SectionTitle>
          {categories.map((category) => (
            <OutlinedCard key={categoryKey(category)}>
              <View style={styles.categoryRow}>
                <View style={styles.flex}>
                  <Text
                    variant="bodyMedium"
                    style={[styles.strong, { color: palette.textPrimary }]}
                  >
                    {category.category_name}
                  </Text>
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {`${category.cost_center_name ?? '-'} · ${category.assets_count ?? ''} ${f.preview.assetsCount}`}
                  </Text>
                </View>
                <Text
                  variant="bodyMedium"
                  style={[styles.strong, styles.numeric, { color: palette.textPrimary }]}
                >
                  {fmt(category.depreciation_amount)}
                </Text>
              </View>
            </OutlinedCard>
          ))}

          <SectionTitle>{f.preview.journalPreview}</SectionTitle>
          {categories.map((category) => (
            <JournalCard
              key={categoryKey(category)}
              // Web's table names the category and the cost center (its phone card only the cost
              // center): with several categories the category tells the journals apart.
              caption={`${category.category_name ?? ''}${category.cost_center_name ? ` — ${category.cost_center_name}` : ''}`}
              debit={category.depreciation_expense_ledger?.name}
              credit={category.accumulated_depreciation_ledger?.name}
              amount={category.depreciation_amount}
            />
          ))}
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  previewButton: { alignSelf: 'flex-start' },
  buttonContent: { minHeight: 44 },
  heading: { fontFamily: fonts.semiBold },
  categoryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1 },
  strong: { fontFamily: fonts.medium },
  numeric: { fontVariant: ['tabular-nums'] },
});
