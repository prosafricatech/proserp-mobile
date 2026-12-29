// Port of live-repo organizations/profile/subscriptions/SubscriptionsForm.tsx (and its
// SubscriptionFormContext) as the profile opens it: a new subscription for the signed-in
// organization (isFromProsAfricanSubscriptions = false, no subscription, no duplicate). The start
// date, the duration, the grace period and remarks (ProsControl subscription managers), the
// Modules and Additional Features tabs, the monthly total and the grand total.
// The form sits in a Portal (FullScreenDialog), so the tabs get its state as props instead of
// web's context.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  organizationSubscriptionsApi,
  type ModuleAdditionalFeatureOption,
  type SubscriptionModuleOption,
  type SubscriptionPayload,
} from '../../../../api/modules/organizations/subscriptions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import { ErrorState } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import TextField from '../../../../components/form/TextField';
import { PROS_CONTROL_PERMISSIONS } from '../../../../constants/prosControlPermissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../../bioProduction/shared/bioReferenceQueries';
import { orgProfileKeys } from '../orgProfileQueries';
import AdditionalFeaturesTab from './AdditionalFeaturesTab';
import ModulesTab from './ModulesTab';
import {
  featuresMonthlyCost,
  formatNumber,
  modulesMonthlyCost,
  sanitized,
  type FeatureValues,
  type SelectedFeature,
  type SelectedModule,
} from './subscriptionFormMath';

const t = dictionary.organizationProfile.subscriptions.form;
const v = t.errors.validation;

// Web's schema with isFromProsAfricanSubscriptions = false: at least 3 months, and no required
// organization.
const schema = yup.object({
  id: yup.number().optional(),
  start_date: yup
    .string()
    .required(v.startDate.required)
    .test('valid-date', v.startDate.invalid, (value) => dayjs(value).isValid()),
  remarks: yup.string().optional(),
  months: yup
    .number()
    .nullable()
    .transform((value: number | null, originalValue: unknown) =>
      originalValue === '' ? null : value
    )
    .positive(v.months.positive)
    .required(v.months.required)
    .typeError(v.months.required)
    .min(3, format(v.months.minimum.default, { min: 3 })),
  grace_period: yup.number().min(0, v.gracePeriod.positive).typeError(v.gracePeriod.positive),
  organization_id: yup.number().nullable(),
});

type FormValues = yup.InferType<typeof schema>;

type TabIndex = 0 | 1;

type Props = {
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

export default function SubscriptionsForm({ onDismiss, onSaved }: Props) {
  const { authOrganization, checkPermission, refreshAuth } = useAuth();
  const { palette } = useAppTheme();
  const organization = authOrganization?.organization;

  const [activeTab, setActiveTab] = useState<TabIndex>(0);
  const [notice, setNotice] = useState('');

  // Web userIsProsAfrican: edit rates, grace period and remarks.
  const userIsProsAfrican = checkPermission([PROS_CONTROL_PERMISSIONS.SUBSCRIPTIONS_MANAGE]);

  // ---------- form ----------
  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      id: undefined,
      organization_id: organization?.id ? Number(organization.id) : null,
      start_date: dayjs().toISOString(),
      months: 3,
      remarks: undefined,
      grace_period: 0,
    },
  });
  const months = useWatch({ control, name: 'months' });

  // ---------- module options ----------
  const modulesQuery = useQuery({
    queryKey: orgProfileKeys.subscriptions.moduleOptions(organization?.id),
    queryFn: organizationSubscriptionsApi.moduleOptions,
  });

  // ---------- selections (web modulesSelected, moduleValues, additional features) ----------
  const [modulesSelected, setModulesSelected] = useState<SelectedModule[]>([]);
  // Web moduleValues is the options list with the rates typed in; only the typed rates are kept.
  const [typedRates, setTypedRates] = useState<Record<number, number>>({});
  const [additionalFeaturesSelected, setAdditionalFeaturesSelected] = useState<SelectedFeature[]>(
    []
  );
  const [additionalFeatureValues, setAdditionalFeatureValues] = useState<FeatureValues>({});

  const moduleValues: SubscriptionModuleOption[] = (modulesQuery.data ?? []).map((module) =>
    module.id in typedRates ? { ...module, monthly_rate: typedRates[module.id] } : module
  );

  const toggleModule = (module: SubscriptionModuleOption) =>
    setModulesSelected((existing) =>
      existing.some((present) => present.id === module.id)
        ? existing.filter((present) => present.id !== module.id)
        : [...existing, { ...module, monthly_rate: sanitized(module.monthly_rate) }]
    );

  const changeModuleRate = (moduleId: number, rate: number | null) => {
    setModulesSelected((existing) =>
      existing.map((module) =>
        module.id === moduleId ? { ...module, monthly_rate: sanitized(rate) } : module
      )
    );
    setTypedRates((current) => ({ ...current, [moduleId]: sanitized(rate) }));
  };

  const toggleFeature = (
    feature: ModuleAdditionalFeatureOption,
    values: { quantity: number; rate: number }
  ) =>
    setAdditionalFeaturesSelected((existing) =>
      existing.some((present) => present.id === feature.id)
        ? existing.filter((present) => present.id !== feature.id)
        : [...existing, { ...feature, quantity: values.quantity, rate: values.rate }]
    );

  const changeFeature = (featureId: number, quantity: unknown, rate: unknown) => {
    const next = { quantity: sanitized(quantity), rate: sanitized(rate) };
    setAdditionalFeaturesSelected((existing) =>
      existing.map((feature) => (feature.id === featureId ? { ...feature, ...next } : feature))
    );
    setAdditionalFeatureValues((current) => ({ ...current, [featureId]: next }));
  };

  // ---------- totals (web effects) ----------
  const totalModulesMonthly = modulesMonthlyCost(modulesSelected);
  const totalAdditionalFeaturesMonthlyCost = featuresMonthlyCost(
    additionalFeaturesSelected,
    modulesSelected
  );
  const totalAdditionalFeaturesAmount = totalAdditionalFeaturesMonthlyCost * Number(months);
  const totalModulesAmountAllMonths = totalModulesMonthly * Number(months);

  // ---------- save ----------
  const mutation = useMutation({
    mutationFn: organizationSubscriptionsApi.create,
    onSuccess: (data) => {
      onSaved(data?.message || t.messages.createSuccess);
      onDismiss();
      // Web reloads the page, which reloads the signed-in organization and its
      // active_subscriptions.
      void refreshAuth().catch(() => undefined);
    },
    onError: (error) => {
      const fields: (keyof FormValues)[] = ['start_date', 'months', 'grace_period', 'remarks'];
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (fields.includes(field as keyof FormValues)) {
          setError(field as keyof FormValues, { message });
        }
      });
      setNotice(getErrorMessage(error, t.errors.api.createFailed));
    },
  });

  const onSubmit = (values: FormValues) => {
    if (modulesSelected.length === 0) {
      setNotice(v.modules.required);
      return;
    }
    const payload: SubscriptionPayload = {
      ...values,
      organization_id: values.organization_id ?? null,
      months: Number(values.months),
      grace_period: Number(values.grace_period ?? 0),
      modules: modulesSelected.map((module) => ({ id: module.id, rate: module.monthly_rate })),
      // WEB-QUIRK: every ticked feature is sent, also one whose module was unticked afterwards
      // (the totals leave it out).
      additional_features: additionalFeaturesSelected.map((feature) => ({
        additional_feature_id: feature.id,
        rate: feature.rate,
        quantity: feature.quantity,
      })),
    };
    mutation.mutate(payload);
  };

  const submit = () => {
    if (mutation.isPending) return;
    void handleSubmit(onSubmit)();
  };

  // ---------- body ----------
  const renderTab = () => {
    if (isUnavailableOffline(modulesQuery)) {
      return <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>;
    }
    if (modulesQuery.isError && !modulesQuery.data) {
      return <ErrorState error={modulesQuery.error} onRetry={() => void modulesQuery.refetch()} />;
    }
    return activeTab === 0 ? (
      <ModulesTab
        moduleValues={moduleValues}
        modulesSelected={modulesSelected}
        totalModulesMonthly={totalModulesMonthly}
        userIsProsAfrican={userIsProsAfrican}
        onToggle={toggleModule}
        onRateChange={changeModuleRate}
      />
    ) : (
      <AdditionalFeaturesTab
        modulesSelected={modulesSelected}
        additionalFeaturesSelected={additionalFeaturesSelected}
        additionalFeatureValues={additionalFeatureValues}
        totalAdditionalFeaturesMonthlyCost={totalAdditionalFeaturesMonthlyCost}
        userIsProsAfrican={userIsProsAfrican}
        onToggle={toggleFeature}
        onFeatureChange={changeFeature}
      />
    );
  };

  const tabs: { index: TabIndex; label: string }[] = [
    { index: 0, label: t.labels.modules },
    { index: 1, label: t.labels.additionalFeatures },
  ];

  return (
    <FullScreenDialog
      title={t.messages.new}
      closeLabel={t.buttons.close}
      onDismiss={onDismiss}
      dismissable={!mutation.isPending}
      // Web shows only a progress bar while the module options load.
      loading={modulesQuery.isFetching}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <View style={styles.footer}>
          <View style={styles.totalRow}>
            <Text variant="titleSmall">{`${t.labels.totalMonthlyRate}:`}</Text>
            <Text
              variant="titleSmall"
              accessibilityLabel={`${t.helpTexts.monthlyTotal} ${formatNumber(totalModulesMonthly + totalAdditionalFeaturesMonthlyCost)}`}
            >
              {formatNumber(totalModulesMonthly + totalAdditionalFeaturesMonthlyCost)}
            </Text>
          </View>
          <View style={styles.totalRow}>
            <Text variant="titleSmall">{`${t.labels.grandTotal}:`}</Text>
            <Text
              variant="titleSmall"
              accessibilityLabel={`${t.helpTexts.grandTotal} ${formatNumber(totalModulesAmountAllMonths + totalAdditionalFeaturesAmount)}`}
            >
              {formatNumber(totalModulesAmountAllMonths + totalAdditionalFeaturesAmount)}
            </Text>
          </View>
          <View style={styles.buttons}>
            <Button mode="outlined" compact onPress={onDismiss} disabled={mutation.isPending}>
              {t.buttons.close}
            </Button>
            {activeTab > 0 ? (
              <Button mode="outlined" compact icon="chevron-left" onPress={() => setActiveTab(0)}>
                {t.buttons.previous}
              </Button>
            ) : null}
            {activeTab < 1 ? (
              <Button
                mode="outlined"
                compact
                icon="chevron-right"
                contentStyle={styles.iconRight}
                onPress={() => setActiveTab(1)}
              >
                {t.buttons.next}
              </Button>
            ) : null}
            <Button
              mode="contained"
              compact
              loading={mutation.isPending}
              disabled={mutation.isPending}
              onPress={submit}
            >
              {t.buttons.submit}
            </Button>
          </View>
        </View>
      }
    >
      {/* ---------- start date, duration, grace period ---------- */}
      <Controller
        control={control}
        name="start_date"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <DateTimeInput
            label={t.labels.startDate}
            value={value || null}
            onChange={(next) => onChange(next ?? '')}
            minDate={organization?.recording_start_date ?? undefined}
            error={error?.message}
          />
        )}
      />

      <View style={styles.numbers}>
        <Controller
          control={control}
          name="months"
          // Web: setValue('months', Number(text)), so an empty box is 0.
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <NumberInput
              label={t.labels.months}
              value={value ?? null}
              onChange={(next) => onChange(next ?? 0)}
              error={error?.message}
            />
          )}
        />
        {userIsProsAfrican ? (
          <Controller
            control={control}
            name="grace_period"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <NumberInput
                label={t.labels.gracePeriod}
                value={value ?? null}
                onChange={(next) => onChange(next ?? 0)}
                error={error?.message}
              />
            )}
          />
        ) : null}
      </View>

      {/* ---------- tabs ---------- */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
      >
        {tabs.map(({ index, label }) => {
          const selected = index === activeTab;
          return (
            <Chip
              key={index}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              hitSlop={6}
              onPress={() => setActiveTab(index)}
              selectedColor={selected ? palette.primaryContrast : undefined}
              style={selected ? { backgroundColor: palette.primary } : null}
            >
              {label}
            </Chip>
          );
        })}
      </ScrollView>

      {renderTab()}

      {/* Deviation: web keeps remarks beside the totals in the dialog's footer; on a phone the
          field sits at the end of the scrolling form. */}
      {userIsProsAfrican ? (
        <TextField
          control={control}
          name="remarks"
          label={t.labels.remarks}
          multiline
          numberOfLines={2}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  footer: { flex: 1, gap: 4 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
  iconRight: { flexDirection: 'row-reverse' },
  numbers: { flexDirection: 'row', gap: 8 },
  tabs: { gap: 8, paddingVertical: 4 },
});
