import { useQuery } from '@tanstack/react-query';
import React, { useRef } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Chip, Icon, ProgressBar, Text } from 'react-native-paper';
import {
  hrDashboardApi,
  type HrDashboardData,
} from '../../../api/modules/humanResources/hrDashboard/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { formatMoney } from '../payroll/payrollUtils';
import { useHrNavigation } from './useHrNavigation';

const t = dictionary.hr.hrDashboard;

// All four detail cards share this height so they line up evenly; each list scrolls inside.
const DETAIL_CARD_HEIGHT = 360;

const APPROVED_OR_LATER = ['approved', 'posted', 'partially_paid', 'paid', 'completed'];

type Tone = 'primary' | 'info' | 'warning' | 'error' | 'success' | 'secondary';
type CardKey = 'leave' | 'loans' | 'contracts' | 'birthdays';

// ===== Small building blocks =====

function StatTile({
  icon,
  label,
  value,
  sub,
  tone,
  onPress,
}: {
  icon: string;
  label: string;
  value: React.ReactNode;
  sub?: string;
  tone?: Tone;
  onPress?: () => void;
}) {
  const { palette } = useAppTheme();
  const color = tone ? palette[tone] : palette.textSecondary;
  return (
    <Card
      mode="outlined"
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      style={[styles.tile, { backgroundColor: palette.paper }]}
    >
      <View style={styles.tileContent}>
        <View style={[styles.tileIcon, { borderColor: color }]}>
          <Icon source={icon} size={24} color={color} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.tileValue, { color: palette.textPrimary }]}>{value}</Text>
          <Text variant="bodySmall" numberOfLines={2} style={{ color: palette.textSecondary }}>
            {label}
          </Text>
          {sub ? (
            <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
              {sub}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function DetailCard({
  title,
  cardKey,
  onCardLayout,
  children,
}: {
  title: string;
  cardKey: CardKey;
  onCardLayout: (key: CardKey, y: number) => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <View onLayout={(event) => onCardLayout(cardKey, event.nativeEvent.layout.y)}>
      <View
        style={[
          styles.detailCard,
          { backgroundColor: palette.paper, borderColor: palette.divider },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>{title}</Text>
        <ScrollView nestedScrollEnabled style={styles.flex} contentContainerStyle={styles.cardList}>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

function EmptyText({ text }: { text: string }) {
  const { palette } = useAppTheme();
  return <Text style={[styles.empty, { color: palette.textSecondary }]}>{text}</Text>;
}

// Web MobileRowCard: the phone stand-in for each table row, one stacked card per row.
function RowCard({ onPress, children }: { onPress?: () => void; children: React.ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.rowCard,
        { borderColor: palette.divider, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

function EmployeeHeading({ name, number }: { name: string; number?: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.flex}>
      <Text numberOfLines={1} style={[styles.rowName, { color: palette.textPrimary }]}>
        {name}
      </Text>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {number}
      </Text>
    </View>
  );
}

// Text with the {period} placeholder in bold, like web's split + <strong>.
function PeriodAlert({ text, period, tone }: { text: string; period: string; tone: Tone }) {
  const { palette } = useAppTheme();
  const [before, after] = text.split('{period}');
  return (
    <View style={[styles.alert, { backgroundColor: `${palette[tone]}1A` }]}>
      <Icon
        source={tone === 'warning' ? 'alert-outline' : 'information-outline'}
        size={20}
        color={palette[tone]}
      />
      <Text style={[styles.flex, { color: palette.textPrimary }]}>
        {before}
        <Text style={styles.bold}>{period}</Text>
        {after}
      </Text>
    </View>
  );
}

// ===== Screen =====

// Port of live-repo humanResources/dashboard/HrDashboard.tsx (web route /humanResources/dashboard).
export function HrDashboard() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { openEmployees, openEmployee } = useHrNavigation();

  const { data, isFetching, isRefetching, refetch } = useQuery<HrDashboardData>({
    queryKey: ['humanResources', authOrganization?.organization.id, 'hrDashboard'],
    queryFn: () => hrDashboardApi.get(),
  });

  // Stat tiles for the four detail cards scroll down to that card instead of navigating.
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const cardOffsets = useRef<Partial<Record<CardKey, number>>>({});
  const cardsTop = useRef(0);
  const scrollTo = (key: CardKey) => {
    const y = cardOffsets.current[key];
    if (y != null) scrollRef.current?.scrollTo({ y: cardsTop.current + y, animated: true });
  };
  const handleCardLayout = (key: CardKey, y: number) => {
    cardOffsets.current[key] = y;
  };
  const goToEmployee = openEmployee ? (id: number) => () => openEmployee(id) : () => undefined;

  if (isFetching && !data) {
    return <ProgressBar indeterminate />;
  }

  const onLeave = data?.employees_on_leave || [];
  const loans = data?.active_loans || { total_outstanding: 0, count: 0, rows: [] };
  const expiringContracts = data?.expiring_contracts || [];
  const birthdays = data?.upcoming_birthdays || [];
  const headcount = data?.headcount || { total_employees: 0, new_hires_this_month: 0 };
  const pending = data?.pending_approvals || { loan_requests: 0, leave_requests: 0 };
  const payroll = data?.current_payroll;
  const pendingTotal = pending.loan_requests + pending.leave_requests;

  const payrollHasApprovedOrLater = (payroll?.runs || []).some((run) =>
    APPROVED_OR_LATER.includes(run.status)
  );

  return (
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={styles.screen}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          tintColor={palette.primary}
        />
      }
    >
      {payroll && !payroll.has_any_run ? (
        <PeriodAlert text={t.alerts.noPayrollRun} period={payroll.period_label} tone="warning" />
      ) : null}
      {payroll && payroll.has_any_run && !payrollHasApprovedOrLater ? (
        <PeriodAlert text={t.alerts.payrollInDraft} period={payroll.period_label} tone="info" />
      ) : null}

      <View style={styles.tiles}>
        <StatTile
          icon="account-group-outline"
          label={t.tiles.activeEmployees}
          value={headcount.total_employees}
          sub={
            headcount.new_hires_this_month > 0
              ? t.tiles.newThisMonth.replace('{count}', String(headcount.new_hires_this_month))
              : undefined
          }
          tone="primary"
          onPress={openEmployees}
        />
        <StatTile
          icon="beach"
          label={t.tiles.onLeaveToday}
          value={onLeave.length}
          tone="info"
          onPress={() => scrollTo('leave')}
        />
        <StatTile
          icon="cash-multiple"
          label={t.tiles.activeLoans}
          value={loans.count}
          sub={
            loans.count > 0
              ? t.tiles.owed.replace('{amount}', formatMoney(loans.total_outstanding))
              : undefined
          }
          tone="warning"
          onPress={() => scrollTo('loans')}
        />
        <StatTile
          icon="file-document-outline"
          label={t.tiles.contractsExpiring}
          value={expiringContracts.length}
          tone={expiringContracts.length > 0 ? 'error' : 'success'}
          onPress={() => scrollTo('contracts')}
        />
        <StatTile
          icon="cake-variant-outline"
          label={t.tiles.birthdays}
          value={birthdays.length}
          tone="secondary"
          onPress={() => scrollTo('birthdays')}
        />
        <StatTile
          icon="clipboard-clock-outline"
          label={t.tiles.pendingApprovals}
          value={pendingTotal}
          sub={t.tiles.pendingSub
            .replace('{leave}', String(pending.leave_requests))
            .replace('{loan}', String(pending.loan_requests))}
          tone={pendingTotal > 0 ? 'error' : 'success'}
        />
      </View>

      <View
        style={styles.cards}
        onLayout={(event) => {
          cardsTop.current = event.nativeEvent.layout.y;
        }}
      >
        <DetailCard title={t.cards.onLeaveTitle} cardKey="leave" onCardLayout={handleCardLayout}>
          {onLeave.length === 0 ? (
            <EmptyText text={t.empty.noOneOnLeave} />
          ) : (
            onLeave.map((row) => (
              <RowCard
                key={row.employee_id}
                onPress={openEmployee ? goToEmployee(row.employee_id) : undefined}
              >
                <View style={styles.rowTop}>
                  <EmployeeHeading name={row.employee_name} number={row.employee_number} />
                  <Chip compact>
                    {row.returns_in_days <= 1
                      ? t.today
                      : t.inDaysShort.replace('{count}', String(row.returns_in_days))}
                  </Chip>
                </View>
                <Text
                  variant="bodySmall"
                  style={[styles.rowMeta, { color: palette.textSecondary }]}
                >
                  {row.leave_type}
                </Text>
              </RowCard>
            ))
          )}
        </DetailCard>

        <DetailCard
          title={t.cards.activeLoansTitle}
          cardKey="loans"
          onCardLayout={handleCardLayout}
        >
          {loans.rows.length === 0 ? (
            <EmptyText text={t.empty.noLoans} />
          ) : (
            loans.rows.map((row) => (
              <RowCard
                key={row.loan_id}
                onPress={openEmployee ? goToEmployee(row.employee_id) : undefined}
              >
                <EmployeeHeading name={row.employee_name} number={row.employee_number} />
                <View style={styles.rowAmounts}>
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {`${t.outstandingLabel}: ${formatMoney(row.outstanding_balance)}`}
                  </Text>
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {`${t.installmentLabel}: ${formatMoney(row.installment_amount)}`}
                  </Text>
                </View>
              </RowCard>
            ))
          )}
        </DetailCard>

        <DetailCard
          title={t.cards.contractsTitle}
          cardKey="contracts"
          onCardLayout={handleCardLayout}
        >
          {expiringContracts.length === 0 ? (
            <EmptyText text={t.empty.noContracts} />
          ) : (
            expiringContracts.map((row) => {
              const chipColor = row.days_remaining <= 7 ? palette.error : palette.warning;
              return (
                <RowCard
                  key={row.contract_id}
                  onPress={openEmployee ? goToEmployee(row.employee_id) : undefined}
                >
                  <View style={styles.rowTop}>
                    <EmployeeHeading name={row.employee_name} number={row.employee_number} />
                    <Chip
                      compact
                      style={{ backgroundColor: chipColor }}
                      textStyle={{ color: palette.primaryContrast }}
                    >
                      {row.days_remaining <= 1
                        ? t.tomorrow
                        : t.daysShort.replace('{count}', String(row.days_remaining))}
                    </Chip>
                  </View>
                  <Text
                    variant="bodySmall"
                    style={[styles.rowMeta, { color: palette.textSecondary }]}
                  >
                    {`${row.designation || '-'} · ${t.ends} ${row.end_date}`}
                  </Text>
                </RowCard>
              );
            })
          )}
        </DetailCard>

        <DetailCard
          title={t.cards.birthdaysTitle}
          cardKey="birthdays"
          onCardLayout={handleCardLayout}
        >
          {birthdays.length === 0 ? (
            <EmptyText text={t.empty.noBirthdays} />
          ) : (
            birthdays.map((row) => (
              <RowCard
                key={row.employee_id}
                onPress={openEmployee ? goToEmployee(row.employee_id) : undefined}
              >
                <View style={[styles.rowTop, styles.centered]}>
                  <EmployeeHeading name={row.employee_name} number={row.employee_number} />
                  <Chip compact>{row.days_away === 0 ? t.today : row.next_birthday}</Chip>
                </View>
              </RowCard>
            ))
          )}
        </DetailCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12, paddingBottom: 32 },
  flex: { flex: 1, minWidth: 0 },
  bold: { fontFamily: fonts.bold },
  alert: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 10, alignItems: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, borderRadius: 12 },
  tileContent: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileValue: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 26 },
  cards: { gap: 12 },
  detailCard: { height: DETAIL_CARD_HEIGHT, borderRadius: 12, borderWidth: 1, paddingTop: 14 },
  cardTitle: { fontFamily: fonts.semiBold, fontSize: 16, paddingHorizontal: 14, marginBottom: 8 },
  cardList: { paddingHorizontal: 14, paddingBottom: 14, gap: 8 },
  empty: { textAlign: 'center', paddingVertical: 24 },
  rowCard: { borderWidth: 1, borderRadius: 10, padding: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  centered: { alignItems: 'center' },
  rowName: { fontFamily: fonts.semiBold },
  rowMeta: { marginTop: 4 },
  rowAmounts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, gap: 8 },
});
