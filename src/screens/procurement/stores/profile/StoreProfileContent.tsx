import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { Grns } from '../../grns/Grns';
import { InventoryConsumptionsTab } from '../../inventoryConsumptions/InventoryConsumptionsTab';
import { InventoryTransfer } from '../inventoryTransfer/InventoryTransfer';
import { StoreReports } from '../reports/StoreReports';
import { StockAdjustments } from '../stockAdjustments/StockAdjustments';
import { StoreStock } from '../storeStock/StoreStock';

const t = dictionary.procurementExtra.stores.profile.tabs;

const TAB_INDICES = {
  STOCK: 0,
  GRNS: 1,
  TRANSFERS: 2,
  CONSUMPTIONS: 3,
  ADJUSTMENTS: 4,
  REPORTS: 5,
};

// Web keeps the open tab in sessionStorage ('storeProfileActiveTab'), shared by every store
// profile for the browser session; mobile keeps it for the app session.
let savedTab: number | null = null;

const saveTab = (tab: number) => {
  savedTab = tab;
};

type CheckPermission = (permissions: string | string[], mustHaveAll?: boolean) => boolean;

// WEB-QUIRK: web validates the saved tab against REPORTS only when the user may see
// adjustments (otherwise against ADJUSTMENTS), whatever the reports permission.
function restoreTab(checkOrganizationPermission: CheckPermission) {
  if (savedTab === null) return TAB_INDICES.STOCK;
  const maxTab = checkOrganizationPermission([
    PERMISSIONS.STOCK_ADJUSTMENTS_READ,
    PERMISSIONS.STOCK_ADJUSTMENTS_CREATE,
    PERMISSIONS.STOCK_ADJUSTMENTS_EDIT,
    PERMISSIONS.STOCK_ADJUSTMENTS_DELETE,
  ])
    ? TAB_INDICES.REPORTS
    : TAB_INDICES.REPORTS - 1;
  return savedTab >= 0 && savedTab <= maxTab ? savedTab : TAB_INDICES.STOCK;
}

// Mobile: a tab the user has opened stays mounted when they switch away (web renders only the
// open tab), so its list keeps its data, scroll position and pages. Like React Navigation's
// ResourceSavingView, a hidden tab keeps its size but moves off screen, and ignores touches
// and screen readers.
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

// Port of live-repo stores/[store_id]/StoreProfileContent.tsx: the tabs and their permission
// rules. Users who can transfer stock but not read stores only get the Transfers tab.
export default function StoreProfileContent() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [content, setContent] = useState(() => restoreTab(checkOrganizationPermission));
  // Tabs opened so far, kept mounted (see TabPanel).
  const [visitedTabs, setVisitedTabs] = useState<number[]>(() => [content]);

  const selectTab = (tab: number) => {
    saveTab(tab);
    setContent(tab);
    setVisitedTabs((current) => (current.includes(tab) ? current : [...current, tab]));
  };

  // ---------- permissions ----------
  const hasStoresRead = checkOrganizationPermission([PERMISSIONS.STORES_READ]);
  const hasStoresReports = checkOrganizationPermission([PERMISSIONS.STORES_REPORTS]);
  const hasTransferPermission = checkOrganizationPermission([
    PERMISSIONS.INVENTORY_TRANSFERS_READ,
    PERMISSIONS.INVENTORY_TRANSFERS_CREATE,
    PERMISSIONS.INVENTORY_TRANSFERS_EDIT,
    PERMISSIONS.INVENTORY_TRANSFERS_DELETE,
  ]);
  const hasAdjustmentsPermission = checkOrganizationPermission([
    PERMISSIONS.STOCK_ADJUSTMENTS_READ,
    PERMISSIONS.STOCK_ADJUSTMENTS_CREATE,
    PERMISSIONS.STOCK_ADJUSTMENTS_EDIT,
    PERMISSIONS.STOCK_ADJUSTMENTS_DELETE,
  ]);
  const transfersOnly = !hasStoresRead && hasTransferPermission;

  // ---------- tabs ----------
  let availableTabs: { label: string; value: number }[] = [];
  if (transfersOnly) {
    availableTabs = [{ label: t.transfers, value: TAB_INDICES.TRANSFERS }];
  } else if (hasStoresRead) {
    availableTabs = [
      { label: t.stock, value: TAB_INDICES.STOCK },
      { label: t.grns, value: TAB_INDICES.GRNS },
      { label: t.consumptions, value: TAB_INDICES.CONSUMPTIONS },
    ];
    if (hasTransferPermission) {
      availableTabs.splice(2, 0, { label: t.transfers, value: TAB_INDICES.TRANSFERS });
    }
    if (hasAdjustmentsPermission) {
      availableTabs.push({ label: t.adjustments, value: TAB_INDICES.ADJUSTMENTS });
    }
    if (hasStoresReports) {
      availableTabs.push({ label: t.reports, value: TAB_INDICES.REPORTS });
    }
  }
  const selectedTab = transfersOnly ? TAB_INDICES.TRANSFERS : content;

  // ---------- content ----------
  // Like web, the content follows the selected tab without re-checking the tab permissions
  // (only Adjustments is checked).
  const tabContent = (tab: number): React.ReactNode => {
    switch (tab) {
      case TAB_INDICES.GRNS:
        return <Grns />;
      case TAB_INDICES.TRANSFERS:
        return <InventoryTransfer />;
      case TAB_INDICES.CONSUMPTIONS:
        return <InventoryConsumptionsTab />;
      case TAB_INDICES.ADJUSTMENTS:
        return hasAdjustmentsPermission ? <StockAdjustments /> : null;
      case TAB_INDICES.REPORTS:
        return <StoreReports />;
      default:
        return <StoreStock />;
    }
  };
  const mountedTabs = transfersOnly ? [TAB_INDICES.TRANSFERS] : visitedTabs;

  return (
    <View style={styles.flex}>
      {availableTabs.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
          accessibilityRole="tablist"
          style={styles.tabBar}
        >
          {availableTabs.map((tab) => {
            const selected = tab.value === selectedTab;
            return (
              <Chip
                key={tab.value}
                selected={selected}
                showSelectedCheck={false}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => (transfersOnly ? undefined : selectTab(tab.value))}
                style={selected ? { backgroundColor: palette.primary } : null}
                textStyle={selected ? { color: palette.primaryContrast } : null}
              >
                {tab.label}
              </Chip>
            );
          })}
        </ScrollView>
      ) : null}
      {/* The lists are FlatLists: they sit in a flex View, never inside a ScrollView. */}
      <View style={styles.flex}>
        {mountedTabs.map((tab) => (
          <TabPanel key={tab} visible={tab === selectedTab}>
            {tabContent(tab)}
          </TabPanel>
        ))}
      </View>
    </View>
  );
}

// How far a hidden tab moves (React Navigation's ResourceSavingView uses the same offset).
const OFFSCREEN = 30000;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: { overflow: 'hidden' },
  offscreen: { flex: 1, top: OFFSCREEN },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
});
