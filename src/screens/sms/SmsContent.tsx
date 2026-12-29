// Port of live-repo sms/Sms.tsx below its page gate (Sms.tsx): the SMS balance card, then the
// Send SMS, Bulk Send, Messages and Transactions tabs. Web's "SMS" page heading is the screen's
// header title here.

import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import { smsApi } from '../../api/modules/sms/services';
import type { SmsMessage, SmsTransaction } from '../../api/modules/sms/types';
import { useAuth } from '../../auth/AuthProvider';
import ProsRqList from '../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../components/list/ProsRqList/types';
import { dictionary } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';
import SmsBalanceCard from './SmsBalanceCard';
import SmsBulkSendForm from './SmsBulkSendForm';
import SmsMessageListItem from './SmsMessageListItem';
import SmsSendForm from './SmsSendForm';
import SmsTransactionListItem from './SmsTransactionListItem';
import { smsKeys } from './smsQueries';

const t = dictionary.admin.sms;

type TabKey = 'send' | 'bulkSend' | 'messages' | 'transactions';

// Web tab order; web opens on Send SMS.
const TABS: TabKey[] = ['send', 'bulkSend', 'messages', 'transactions'];

// The lists have no filters (web passes empty queryParams).
const NO_FILTERS = {};
type NoFilters = typeof NO_FILTERS;

// Web JumboRqList: 10 a page, no search toolbar.
const PAGE_SIZE = 10;

function tabContent(tab: TabKey) {
  switch (tab) {
    case 'bulkSend':
      return <SmsBulkSendForm />;
    case 'messages':
      return <SmsMessages />;
    case 'transactions':
      return <SmsTransactions />;
    default:
      return <SmsSendForm />;
  }
}

export default function SmsContent() {
  const { authOrganization } = useAuth();

  // Web reloads the page when another organization is loaded; here the drawer keeps this screen
  // mounted, so a new organization starts a fresh page (no message typed for the previous one).
  return <SmsPage key={authOrganization?.organization.id} />;
}

function SmsPage() {
  const { palette } = useAppTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('send');
  // Tabs opened so far, kept mounted (see TabPanel).
  const [visitedTabs, setVisitedTabs] = useState<TabKey[]>(['send']);
  const mountedTabs = TABS.filter((tab) => tab === activeTab || visitedTabs.includes(tab));

  const selectTab = (tab: TabKey) => {
    setActiveTab(tab);
    setVisitedTabs((current) => (current.includes(tab) ? current : [...current, tab]));
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <SmsBalanceCard />

      {/* ---------- tab bar ---------- */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
        style={styles.tabBar}
      >
        {TABS.map((tab) => {
          const selected = tab === activeTab;
          return (
            <Chip
              key={tab}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => selectTab(tab)}
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {t.tabs[tab]}
            </Chip>
          );
        })}
      </ScrollView>

      {/* ---------- tab content ---------- */}
      {/* The lists are FlatLists: they sit in a flex View, never inside a ScrollView. */}
      <View style={styles.flex}>
        {mountedTabs.map((tab) => (
          <TabPanel key={tab} visible={tab === activeTab}>
            {tabContent(tab)}
          </TabPanel>
        ))}
      </View>
    </View>
  );
}

// ---------- Messages tab (web JumboRqList ['sms-messages']) ----------
function SmsMessages() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState(NO_FILTERS);

  return (
    <ProsRqList<SmsMessage, NoFilters>
      title=""
      searchable={false}
      queryKey={smsKeys.messages(authOrganization?.organization.id)}
      fetchPage={({ page, limit }: ProsRqPageRequest<NoFilters>) =>
        smsApi.messages({ page, limit })
      }
      filters={filters}
      emptyFilters={NO_FILTERS}
      onFiltersChange={setFilters}
      pageSize={PAGE_SIZE}
      renderItem={(message) => <SmsMessageListItem message={message} />}
      keyExtractor={(message) => String(message.id)}
    />
  );
}

// ---------- Transactions tab (web JumboRqList ['sms-transactions']) ----------
function SmsTransactions() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState(NO_FILTERS);

  return (
    <ProsRqList<SmsTransaction, NoFilters>
      title=""
      searchable={false}
      queryKey={smsKeys.transactions(authOrganization?.organization.id)}
      fetchPage={({ page, limit }: ProsRqPageRequest<NoFilters>) =>
        smsApi.transactions({ page, limit })
      }
      filters={filters}
      emptyFilters={NO_FILTERS}
      onFiltersChange={setFilters}
      pageSize={PAGE_SIZE}
      renderItem={(transaction) => <SmsTransactionListItem transaction={transaction} />}
      keyExtractor={(transaction) => String(transaction.id)}
    />
  );
}

// Mobile: a tab the user has opened stays mounted when they switch away (web renders only the
// open tab), so a half-written message, the last send's result and the lists' pages are kept.
// Like React Navigation's ResourceSavingView, a hidden tab keeps its size but moves off screen,
// and ignores touches and screen readers.
function TabPanel({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.panel]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <View collapsable={false} style={visible ? styles.flex : styles.offscreen}>
        {children}
      </View>
    </View>
  );
}

// How far a hidden tab moves (React Navigation's ResourceSavingView uses the same offset).
const OFFSCREEN = 30000;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  panel: { overflow: 'hidden' },
  offscreen: { flex: 1, top: OFFSCREEN },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
});
