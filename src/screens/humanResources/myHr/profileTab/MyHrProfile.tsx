import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, Icon, Text } from 'react-native-paper';
import type { MyHrProfile as MyHrProfileType } from '../../../../api/modules/humanResources/myHr/profile/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { capitalize, contractStatusColor, formatLabel, formatMoney } from '../myHrFormat';

const t = dictionary.myHr.profile;

type InfoItemDef = {
  key: string;
  label: string;
  value?: string | null;
  icon: string;
};

function StatCard({
  icon,
  label,
  children,
}: {
  icon: string;
  label: string;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.statCard, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <Icon source={icon} size={24} color={palette.primary} />
      <View style={styles.shrink}>
        <Text variant="labelSmall" style={{ color: palette.textSecondary }} numberOfLines={1}>
          {label}
        </Text>
        {children}
      </View>
    </View>
  );
}

function InfoSection({ title, items }: { title: string; items: InfoItemDef[] }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.section, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
      {items.map((item) => (
        <View key={item.key} style={[styles.infoItem, { borderColor: palette.divider }]}>
          <Icon source={item.icon} size={20} color={palette.primary} />
          <View style={styles.shrink}>
            <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
              {item.label}
            </Text>
            <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
              {item.value || '—'}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function EmptySection({ title, message }: { title: string; message: string }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.section, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
      <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
        {message}
      </Text>
    </View>
  );
}

type Props = {
  profile?: MyHrProfileType;
  isLoading?: boolean;
};

// Port of live-repo humanResources/myHr/profileTab/MyHrProfile.tsx.
export default function MyHrProfile({ profile, isLoading = false }: Props) {
  const { palette } = useAppTheme();

  if (isLoading) return <ActivityIndicator style={styles.loading} />;
  if (!profile) return null;

  const contract = profile.active_contract;
  const bank = profile.primary_bank_account;

  const identitySection: InfoItemDef[] = [
    {
      key: 'employeeNumber',
      label: t.fields.employeeNumber,
      value: profile.employee_number,
      icon: 'badge-account-horizontal-outline',
    },
    {
      key: 'gender',
      label: t.fields.gender,
      value: capitalize(profile.gender),
      icon: 'account-outline',
    },
    {
      key: 'dateOfBirth',
      label: t.fields.dateOfBirth,
      value: profile.date_of_birth ? readableDate(profile.date_of_birth, false) : undefined,
      icon: 'calendar-month-outline',
    },
    {
      key: 'nationalId',
      label: t.fields.nationalId,
      value: profile.national_id,
      icon: 'fingerprint',
    },
    {
      key: 'passportNumber',
      label: t.fields.passportNumber,
      value: profile.passport_number,
      icon: 'badge-account-horizontal-outline',
    },
  ];

  const contactSection: InfoItemDef[] = [
    {
      key: 'phoneNumber',
      label: t.fields.phoneNumber,
      value: profile.phone_number,
      icon: 'card-account-phone-outline',
    },
    { key: 'email', label: t.fields.email, value: profile.email, icon: 'email-outline' },
    { key: 'address', label: t.fields.address, value: profile.address, icon: 'home-outline' },
  ];

  const employmentSection: InfoItemDef[] = [
    {
      key: 'department',
      label: t.fields.department,
      value: profile.department?.name,
      icon: 'office-building-outline',
    },
    {
      key: 'costCenter',
      label: t.fields.costCenter,
      value: profile.cost_center?.name,
      icon: 'office-building-outline',
    },
    {
      key: 'employmentType',
      label: t.fields.employmentType,
      value: formatLabel(profile.employment_type),
      icon: 'briefcase-outline',
    },
    {
      key: 'joinDate',
      label: t.fields.joinDate,
      value: profile.join_date ? readableDate(profile.join_date, false) : undefined,
      icon: 'calendar-check-outline',
    },
  ];

  const contractSection: InfoItemDef[] | null = contract
    ? [
        {
          key: 'designation',
          label: t.fields.designation,
          value: contract.designation?.title,
          icon: 'card-account-details-outline',
        },
        {
          key: 'contractType',
          label: t.fields.contractType,
          value: formatLabel(contract.contract_type),
          icon: 'briefcase-outline',
        },
        {
          key: 'startDate',
          label: t.fields.startDate,
          value: contract.start_date ? readableDate(contract.start_date, false) : undefined,
          icon: 'calendar-month-outline',
        },
        {
          key: 'basicSalary',
          label: t.fields.basicSalary,
          value: formatMoney(contract.basic_salary),
          icon: 'cash-multiple',
        },
      ]
    : null;

  const bankSection: InfoItemDef[] | null = bank
    ? [
        {
          key: 'bank',
          label: t.fields.bank,
          value: bank.bank?.name || bank.bank_name,
          icon: 'bank-outline',
        },
        {
          key: 'accountName',
          label: t.fields.accountName,
          value: bank.account_name,
          icon: 'account-outline',
        },
        {
          key: 'accountNumber',
          label: t.fields.accountNumber,
          value: bank.account_number,
          icon: 'credit-card-outline',
        },
      ]
    : null;

  return (
    <View style={styles.wrap}>
      {/* Quick-glance strip */}
      <View style={styles.stats}>
        <StatCard icon="office-building-outline" label={t.fields.department}>
          <Text style={[styles.statValue, { color: palette.textPrimary }]} numberOfLines={1}>
            {profile.department?.name || '—'}
          </Text>
        </StatCard>
        <StatCard icon="card-account-details-outline" label={t.fields.designation}>
          <Text style={[styles.statValue, { color: palette.textPrimary }]} numberOfLines={1}>
            {contract?.designation?.title || '—'}
          </Text>
        </StatCard>
        <StatCard icon="briefcase-outline" label={t.fields.employmentType}>
          <Text style={[styles.statValue, { color: palette.textPrimary }]} numberOfLines={1}>
            {formatLabel(profile.employment_type) || '—'}
          </Text>
        </StatCard>
        <StatCard icon="badge-account-outline" label={t.fields.contractStatus}>
          {contract ? (
            <Chip
              compact
              mode="outlined"
              style={[styles.chip, { borderColor: contractStatusColor(contract.status, palette) }]}
              textStyle={{ color: contractStatusColor(contract.status, palette) }}
            >
              {capitalize(contract.status)}
            </Chip>
          ) : (
            <Text style={[styles.statValue, { color: palette.textPrimary }]}>{t.noContract}</Text>
          )}
        </StatCard>
      </View>

      <InfoSection title={t.sections.identity} items={identitySection} />
      <InfoSection title={t.sections.contact} items={contactSection} />
      <InfoSection title={t.sections.employment} items={employmentSection} />

      {contractSection ? (
        <InfoSection title={t.sections.currentContract} items={contractSection} />
      ) : (
        <EmptySection title={t.sections.currentContract} message={t.noActiveContract} />
      )}

      {bankSection ? (
        <InfoSection title={t.sections.primaryBankAccount} items={bankSection} />
      ) : (
        <EmptySection title={t.sections.primaryBankAccount} message={t.noPrimaryBank} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 32 },
  wrap: { gap: 16 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  statValue: { fontFamily: fonts.bold, fontSize: 15 },
  chip: { alignSelf: 'flex-start', marginTop: 2 },
  shrink: { flexShrink: 1, minWidth: 0 },
  section: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 10 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, marginBottom: 2 },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  infoValue: { fontFamily: fonts.medium, fontSize: 14 },
});
