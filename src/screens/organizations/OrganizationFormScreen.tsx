import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Button, Checkbox, Divider, HelperText, Snackbar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { applyServerErrors } from '../../auth/serverErrors';
import type { Organization } from '../../auth/types';
import { FormMessage } from '../../components/auth/AuthLinks';
import GradientButton from '../../components/auth/GradientButton';
import { EmptyState, ErrorState, Loading } from '../../components/common/ScreenState';
import ColorField from '../../components/form/ColorField';
import DateField from '../../components/form/DateField';
import ImageField, { type PickedImage } from '../../components/form/ImageField';
import SelectField, { type SelectOption } from '../../components/form/SelectField';
import TextField from '../../components/form/TextField';
import { COUNTRIES } from '../../constants/countries';
import { MODULES } from '../../constants/modules';
import { PERMISSIONS } from '../../constants/permissions';
import { PROS_CONTROL_PERMISSIONS } from '../../constants/prosControlPermissions';
import { dictionary } from '../../i18n';
import {
  organizationsApi,
  type OrganizationValues,
} from '../../api/modules/organizations/services';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { darkPalette, fonts, lightPalette } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'OrganizationForm'>;

const t = dictionary.organizationForm;
const e = t.errors;
const HEX = /^#([0-9A-Fa-f]{3}){1,2}$/;
const optionalNumber = (test: (n: number) => boolean, message: string) =>
  yup
    .string()
    .nullable()
    .default('')
    .test('n', message, (v) => !v || (Number.isFinite(Number(v)) && test(Number(v))));

// Web: letterheadImageSchema — optional PNG/JPG up to 2MB, matching what the API accepts.
// The size is checked only when the picker reports it; the API checks it again.
const letterheadImage = () =>
  yup
    .mixed<PickedImage>()
    .nullable()
    .default(null)
    .test('type', e.fileUploadType, (f) => !f || ['image/png', 'image/jpeg'].includes(f.type))
    .test('size', e.fileUploadSize, (f) => !f?.size || f.size <= 2 * 1024 * 1024);

// Same rules as live-repo src/components/organizations/form/OrganizationForm.tsx. Number fields
// are kept as strings while typing (TextInput gives strings) and converted on submit.
const schema = yup.object({
  name: yup.string().trim().required(e.nameRequired).min(3, e.nameMin).max(100, e.nameMax),
  email: yup.string().trim().email(e.emailInvalid).nullable().default(''),
  phone: yup
    .string()
    .trim()
    .required(e.phoneRequired)
    .matches(/^\+?[0-9]{10,15}$/, e.phoneInvalid),
  tin: yup.string().trim().nullable().default(''),
  recording_start_date: yup.string().required(e.recordingStartRequired),
  address: yup.string().trim().nullable().default(''),
  website: yup
    .string()
    .trim()
    .matches(
      /^$|((https?):\/\/)?(www\.)?[a-z0-9]+(\.[a-z]{2,}){1,3}(#?\/?[a-zA-Z0-9#]+)*\/?(\?[a-zA-Z0-9-_]+=[a-zA-Z0-9-%]+&?)?$/,
      e.websiteInvalid
    )
    .nullable()
    .default(''),
  country_code: yup.string().required(e.countryRequired),
  currency_code: yup.string().required(e.currencyRequired),
  vat_registered: yup.boolean().default(false),
  vrn: yup
    .string()
    .trim()
    .when('vat_registered', {
      is: true,
      then: (s) => s.required(e.vrnRequired),
      otherwise: (s) => s.nullable(),
    })
    .default(''),
  vat_percentage: yup
    .string()
    .when('vat_registered', {
      is: true,
      then: (s) =>
        s
          .required(e.vatRequired)
          .test('range', e.vatRange, (v) => Number(v) > 0 && Number(v) <= 100),
      otherwise: (s) => s.nullable(),
    })
    .default('18'),
  defer_grn_billing: yup.boolean().default(false),
  defer_project_certificate_invoicing: yup.boolean().default(false),
  generate_invoices_for_project_certificates: yup.boolean().default(false),
  standard_hours_per_month: optionalNumber((n) => n > 0, e.hoursInvalid),
  employee_number_prefix: yup.string().trim().max(20, e.prefixMax).nullable().default(''),
  employee_number_padding: optionalNumber((n) => n >= 1 && n <= 10, e.digitsRange),
  main_color: yup.string().required(e.colorInvalid).matches(HEX, e.colorInvalid),
  light_color: yup.string().required(e.colorInvalid).matches(HEX, e.colorInvalid),
  dark_color: yup.string().required(e.colorInvalid).matches(HEX, e.colorInvalid),
  contrast_text: yup.string().required(e.colorInvalid).matches(HEX, e.colorInvalid),
  tagline: yup.string().trim().max(50, e.taglineMax).nullable().default(''),
  logo: yup.mixed<PickedImage>().nullable().default(null),
  organization_symbol: yup.mixed<PickedImage>().nullable().default(null),
  pdf_template: yup
    .string()
    .oneOf(['standard', 'letterhead'] as const)
    .default('standard'),
  header_image: letterheadImage(),
  footer_image: letterheadImage(),
  remove_header_image: yup.boolean().default(false),
  remove_footer_image: yup.boolean().default(false),
  hide_letterhead_contacts: yup.boolean().default(false),
  hide_letterhead_tax_numbers: yup.boolean().default(false),
});

type Values = yup.InferType<typeof schema>;
const FIELDS = Object.keys(schema.fields) as (keyof Values)[];

type CheckRowName =
  | 'vat_registered'
  | 'defer_grn_billing'
  | 'defer_project_certificate_invoicing'
  | 'generate_invoices_for_project_certificates'
  | 'remove_header_image'
  | 'remove_footer_image'
  | 'hide_letterhead_contacts'
  | 'hide_letterhead_tax_numbers';

function CheckRow({
  control,
  name,
  label,
}: {
  control: Control<Values>;
  name: CheckRowName;
  label: string;
}) {
  const { palette } = useAppTheme();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => (
        <View style={styles.checkRow}>
          <Checkbox.Android
            status={value ? 'checked' : 'unchecked'}
            onPress={() => onChange(!value)}
          />
          <Text
            style={[styles.checkLabel, { color: palette.textPrimary }]}
            onPress={() => onChange(!value)}
          >
            {label}
          </Text>
        </View>
      )}
    />
  );
}

const countryOptions: SelectOption[] = COUNTRIES.map((c) => ({
  value: c.code,
  label: c.name,
  description: c.dialCode,
}));
const currencyOptions: SelectOption[] = Array.from(
  new Map(COUNTRIES.map((c) => [c.currency.code, c.currency])).values()
)
  .sort((a, b) => a.code.localeCompare(b.code))
  .map((c) => ({ value: c.code, label: `${c.code} — ${c.name}`, description: c.symbol }));
const pdfTemplateOptions: SelectOption[] = [
  { value: 'standard', label: t.standardTemplate },
  { value: 'letterhead', label: t.letterheadTemplate },
];

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

// Default values exactly as the web form builds them (new or from an existing organization).
const toFormValues = (org: Organization | null, isDark: boolean): Values => {
  const theme = isDark ? darkPalette : lightPalette;
  const settings = org?.settings ?? {};
  return {
    name: org?.name ?? '',
    email: str(org?.email),
    phone: str(org?.phone),
    tin: str(org?.tin),
    recording_start_date: str(org?.recording_start_date),
    address: str(org?.address),
    website: str(org?.website),
    country_code: str(org?.country_code),
    currency_code: str(
      org?.base_currency?.code ?? COUNTRIES.find((c) => c.code === org?.country_code)?.currency.code
    ),
    vat_registered: !!settings.vat_registered,
    vrn: str(settings.vrn),
    vat_percentage: str(settings.vat_percentage || 18),
    defer_grn_billing: !!settings.defer_grn_billing,
    defer_project_certificate_invoicing: !!settings.defer_project_certificate_invoicing,
    generate_invoices_for_project_certificates:
      !!settings.generate_invoices_for_project_certificates,
    standard_hours_per_month: str(settings.standard_hours_per_month),
    employee_number_prefix: str(settings.employee_number_prefix),
    employee_number_padding: str(settings.employee_number_padding),
    main_color: settings.main_color || theme.primary,
    light_color: settings.light_color || '#bec5da',
    dark_color: settings.dark_color || (isDark ? '#5E3BB7' : '#473bb7'),
    contrast_text: settings.contrast_text || theme.primaryContrast,
    tagline: str(settings.tagline),
    logo: null,
    organization_symbol: null,
    pdf_template: settings.pdf_template === 'letterhead' ? 'letterhead' : 'standard',
    header_image: null,
    footer_image: null,
    remove_header_image: false,
    remove_footer_image: false,
    hide_letterhead_contacts: !!settings.hide_letterhead_contacts,
    hide_letterhead_tax_numbers: !!settings.hide_letterhead_tax_numbers,
  };
};

const toPayload = (v: Values, org: Organization | null): OrganizationValues => {
  const orNull = (x?: string | null) => (x ? x : null);
  const num = (x?: string | null) => (x ? Number(x) : null);
  return {
    id: org?.id,
    name: v.name,
    email: orNull(v.email),
    phone: v.phone,
    tin: orNull(v.tin),
    recording_start_date: v.recording_start_date,
    address: orNull(v.address),
    website: orNull(v.website),
    country_code: v.country_code,
    currency_code: v.currency_code,
    vat_registered: !!v.vat_registered,
    vrn: v.vat_registered ? orNull(v.vrn) : null,
    vat_percentage: num(v.vat_percentage),
    defer_grn_billing: !!v.defer_grn_billing,
    defer_project_certificate_invoicing: !!v.defer_project_certificate_invoicing,
    generate_invoices_for_project_certificates: !!v.generate_invoices_for_project_certificates,
    standard_hours_per_month: num(v.standard_hours_per_month),
    employee_number_prefix: orNull(v.employee_number_prefix),
    employee_number_padding: num(v.employee_number_padding),
    symbol_path: org?.settings?.symbol_path ?? null,
    main_color: v.main_color,
    light_color: v.light_color,
    dark_color: v.dark_color,
    contrast_text: v.contrast_text,
    tagline: orNull(v.tagline),
    logo: v.logo ?? null,
    organization_symbol: v.organization_symbol ?? null,
    // Web sends these from its form defaults on create too.
    pdf_template: v.pdf_template,
    header_image: v.header_image ?? null,
    footer_image: v.footer_image ?? null,
    remove_header_image: !!v.remove_header_image,
    remove_footer_image: !!v.remove_footer_image,
    hide_letterhead_contacts: !!v.hide_letterhead_contacts,
    hide_letterhead_tax_numbers: !!v.hide_letterhead_tax_numbers,
  };
};

// Port of live-repo OrganizationForm.tsx (create) + EditOrganization.tsx (edit), every field.
export default function OrganizationFormScreen({ navigation, route }: Props) {
  const organizationId = route.params?.organizationId;
  const { checkPermission, checkOrganizationPermission } = useAuth();
  const { isDark } = useAppTheme();

  const canManage = checkPermission(PROS_CONTROL_PERMISSIONS.ORGANIZATIONS_MANAGE);
  const canEdit =
    canManage || (!!organizationId && checkOrganizationPermission(PERMISSIONS.ORGANIZATION_UPDATE));

  const details = useQuery({
    queryKey: ['organizationDetails', organizationId],
    queryFn: () => organizationsApi.details(organizationId!),
    enabled: !!organizationId && canEdit,
  });

  // Web sends users without permission back to the dashboard; here we say why.
  if (!canEdit) return <EmptyState message={t.unauthorized} />;
  if (organizationId && details.isLoading) return <Loading />;
  if (organizationId && details.isError)
    return <ErrorState error={details.error} onRetry={() => details.refetch()} />;

  const organization = details.data ?? null;
  return (
    <OrganizationForm
      key={organization?.id ?? 'new'}
      organization={organization}
      defaults={toFormValues(organization, isDark)}
      onDone={() => (navigation.canGoBack() ? navigation.goBack() : undefined)}
      // Web: after a create, open the new organization's profile.
      onCreated={(id) => navigation.replace('OrganizationProfile', { organizationId: id })}
      onViewProfile={(id) => navigation.navigate('OrganizationProfile', { organizationId: id })}
    />
  );
}

function OrganizationForm({
  organization,
  defaults,
  onDone,
  onCreated,
  onViewProfile,
}: {
  organization: Organization | null;
  defaults: Values;
  onDone: () => void;
  onCreated: (organizationId: string) => void;
  onViewProfile: (organizationId: string) => void;
}) {
  const {
    authOrganization,
    adoptOrganization,
    loadOrganization,
    refreshAuth,
    organizationHasSubscribed,
  } = useAuth();
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: yupResolver(schema), defaultValues: defaults });
  const vatRegistered = useWatch({ control, name: 'vat_registered' });
  const pdfTemplate = useWatch({ control, name: 'pdf_template' });

  // Web opens /organizations/profile/{newId} after a create. The profile only opens for the
  // loaded organization, and the navigator registers it once an organization is loaded, so
  // the move waits until the new organization is the loaded one.
  const [createdId, setCreatedId] = useState<string | null>(null);
  const openedProfile = useRef(false);
  const loadedId = authOrganization?.organization?.id;
  useEffect(() => {
    if (openedProfile.current) return;
    if (createdId && loadedId !== undefined && String(loadedId) === createdId) {
      openedProfile.current = true;
      onCreated(createdId);
    }
  }, [createdId, loadedId, onCreated]);

  // Web shows these only when the *currently loaded* organization has the module.
  const hasProcurement = organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY);
  const hasProjects = organizationHasSubscribed(MODULES.PROJECT_MANAGEMENT);

  const mutation = useMutation({
    mutationFn: async (values: Values) => {
      const payload = toPayload(values, organization);
      if (organization)
        return {
          kind: 'update' as const,
          data: await organizationsApi.update(organization.id, payload),
        };
      return { kind: 'create' as const, data: await organizationsApi.create(payload) };
    },
    onSuccess: async (result) => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      if (result.kind === 'update') {
        queryClient.invalidateQueries({ queryKey: ['organizationDetails'] });
        // Settings such as defer_grn_billing change what the menu shows: refresh the session.
        await refreshAuth();
        setNotice(t.updateSuccess);
        onDone();
        return;
      }
      const created = result.data.newOrganization;
      // Like PUT …/load, creating returns a token scoped to the new organization.
      if (result.data.token && created?.organization?.id) {
        await adoptOrganization({
          token: result.data.token,
          authUser: result.data.authUser,
          authOrganization: created,
        });
      } else if (created?.organization?.id) {
        await loadOrganization(created.organization.id);
      }
      if (created?.organization?.id) setCreatedId(String(created.organization.id));
      else onDone();
    },
    onError: (error) => applyServerErrors(error, setError, FIELDS),
  });

  const submit = () => handleSubmit((values) => mutation.mutate(values))();
  const serverFieldError = useMemo(
    () => Object.values(errors).some((x) => x?.type === 'server'),
    [errors]
  );

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <Section title={t.basicInfo} />
        {/* Web: in edit mode, a link to the organization's profile.
            Deviation: shown only while an organization is loaded, since the profile screen
            exists only then (it sends anyone else to the dashboard, as web does). */}
        {organization && authOrganization ? (
          <Button
            mode="text"
            icon="information"
            style={styles.profileLink}
            onPress={() => onViewProfile(String(organization.id))}
          >
            {dictionary.organizationProfile.header.form.viewProfile}
          </Button>
        ) : null}
        <TextField
          control={control}
          name="name"
          label={t.name}
          icon="domain"
          placeholder={t.namePlaceholder}
        />
        <TextField
          control={control}
          name="email"
          label={t.email}
          icon="email-outline"
          placeholder={t.emailPlaceholder}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextField
          control={control}
          name="phone"
          label={t.phone}
          icon="phone-outline"
          placeholder={t.phonePlaceholder}
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <TextField
          control={control}
          name="website"
          label={t.website}
          icon="web"
          placeholder={t.websitePlaceholder}
          autoCapitalize="none"
          keyboardType="url"
        />
        <DateField control={control} name="recording_start_date" label={t.recordingStart} />
        <TextField
          control={control}
          name="tin"
          label={t.tin}
          icon="card-account-details-outline"
          placeholder={t.tinPlaceholder}
        />
        <SelectField
          control={control}
          name="country_code"
          label={t.country}
          icon="earth"
          options={countryOptions}
          // Web: choosing a country sets its currency.
          onSelect={(option) => {
            const country = COUNTRIES.find((c) => c.code === option.value);
            if (country) setValue('currency_code', country.currency.code, { shouldValidate: true });
          }}
        />
        <SelectField
          control={control}
          name="currency_code"
          label={t.currency}
          icon="cash"
          options={currencyOptions}
        />
        <TextField
          control={control}
          name="address"
          label={t.address}
          icon="map-marker-outline"
          placeholder={t.addressPlaceholder}
        />

        <Section title={t.vatSection} />
        <CheckRow control={control} name="vat_registered" label={t.vatRegistered} />
        {vatRegistered ? (
          <>
            <TextField
              control={control}
              name="vrn"
              label={t.vrn}
              icon="identifier"
              placeholder={t.vrnPlaceholder}
            />
            <TextField
              control={control}
              name="vat_percentage"
              label={t.vatPercentage}
              icon="percent-outline"
              placeholder={t.vatPercentagePlaceholder}
              keyboardType="decimal-pad"
            />
          </>
        ) : null}

        {hasProcurement || hasProjects ? <Section title={t.workflowSection} /> : null}
        {hasProcurement ? (
          <CheckRow control={control} name="defer_grn_billing" label={t.deferGrnBilling} />
        ) : null}
        {hasProjects ? (
          <CheckRow
            control={control}
            name="defer_project_certificate_invoicing"
            label={t.deferCertificateInvoicing}
          />
        ) : null}
        {hasProjects ? (
          <CheckRow
            control={control}
            name="generate_invoices_for_project_certificates"
            label={t.generateCertificateInvoices}
          />
        ) : null}

        <Section title={t.payrollSection} />
        <TextField
          control={control}
          name="standard_hours_per_month"
          label={t.standardHours}
          icon="clock-outline"
          keyboardType="decimal-pad"
          helper={t.standardHoursHelper}
        />
        <TextField
          control={control}
          name="employee_number_prefix"
          label={t.employeePrefix}
          icon="format-letter-case-upper"
          placeholder={t.employeePrefixPlaceholder}
          autoCapitalize="characters"
          helper={t.employeePrefixHelper}
        />
        <TextField
          control={control}
          name="employee_number_padding"
          label={t.employeeDigits}
          icon="numeric"
          placeholder={t.employeeDigitsPlaceholder}
          keyboardType="number-pad"
          helper={t.employeeDigitsHelper}
        />

        <Section title={t.brandingSection} />
        <ImageField
          control={control}
          name="logo"
          label={t.logo}
          helper={t.imageGuide}
          existingUrl={organization?.logo_path}
        />
        <ImageField
          control={control}
          name="organization_symbol"
          label={t.symbol}
          helper={t.imageGuide}
          existingUrl={organization?.settings?.symbol_path}
        />
        <ColorField control={control} name="main_color" label={t.mainColor} />
        <ColorField control={control} name="light_color" label={t.lightColor} />
        <ColorField control={control} name="dark_color" label={t.darkColor} />
        <ColorField
          control={control}
          name="contrast_text"
          label={t.contrastText}
          helper={t.colorGuide}
        />
        <TextField
          control={control}
          name="tagline"
          label={t.tagline}
          icon="format-quote-open"
          placeholder={t.taglinePlaceholder}
        />

        {/* Web: PDF letterhead settings, edit mode only. */}
        {organization ? (
          <>
            <SelectField
              control={control}
              name="pdf_template"
              label={t.pdfTemplate}
              icon="file-document-outline"
              options={pdfTemplateOptions}
            />
            <HelperText type="info" style={styles.selectHelper}>
              {t.pdfTemplateHelper}
            </HelperText>
            {pdfTemplate === 'letterhead'
              ? (['header', 'footer'] as const).map((position) => {
                  const currentImage = organization.settings?.[`${position}_image_path`];
                  return (
                    <View key={position}>
                      <ImageField
                        control={control}
                        name={`${position}_image`}
                        label={position === 'header' ? t.headerImage : t.footerImage}
                        helper={t.letterheadImageHelper}
                        existingUrl={typeof currentImage === 'string' ? currentImage : null}
                        wide
                      />
                      {currentImage ? (
                        <CheckRow
                          control={control}
                          name={`remove_${position}_image`}
                          label={t.remove}
                        />
                      ) : null}
                    </View>
                  );
                })
              : null}
            {pdfTemplate === 'letterhead' ? (
              <>
                <CheckRow
                  control={control}
                  name="hide_letterhead_contacts"
                  label={t.hideContacts}
                />
                <CheckRow
                  control={control}
                  name="hide_letterhead_tax_numbers"
                  label={t.hideTaxNumbers}
                />
              </>
            ) : null}
          </>
        ) : null}

        <FormMessage
          message={mutation.isError && !serverFieldError ? getErrorMessage(mutation.error) : null}
          type="error"
        />
        <GradientButton label={t.submit} onPress={submit} loading={mutation.isPending} />
      </KeyboardAwareScrollView>
      <Snackbar visible={!!notice} onDismiss={() => setNotice(null)} duration={3000}>
        {notice}
      </Snackbar>
    </View>
  );
}

function Section({ title }: { title: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
      <Divider />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  section: { marginTop: 16, marginBottom: 12, gap: 6 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  checkLabel: { flex: 1, paddingTop: 8, lineHeight: 20 },
  profileLink: { alignSelf: 'flex-end' },
  selectHelper: { marginTop: -8, marginBottom: 4 },
});
