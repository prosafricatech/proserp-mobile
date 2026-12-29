// Port of live-repo organizations/profile/subscriptions/SubscriptionItem.tsx as the profile
// renders it (isFromProsAfricanSubscriptions = false): a collapsible card (web Accordion) with
// the created date, the date range, the successor and the status, and inside it the modules and
// additional features with their monthly costs. The ProsControl-only parts (organization row,
// subscription value, edit / duplicate / delete) are not rendered on the profile, so they are
// not ported.

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type {
  Subscription,
  SubscriptionAdditionalFeature,
  SubscriptionModuleLine,
} from '../../../../api/modules/organizations/subscriptions/services';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { currency, readableDate } from '../../../dashboard/format';

const t = dictionary.organizationProfile.subscriptions;

// Web moduleIcons / additionalFeatureIcons, keyed by the backend's names.
const MODULE_ICONS: Record<string, string> = {
  'Accounts & Finance': 'cash',
  'Point Of Sale (POS)': 'point-of-sale',
  'Procurement & Supply': 'cart',
  'Project Management': 'chart-gantt',
  'Fuel Station': 'gas-station-outline',
  'Manufacturing & Processing': 'robot-industrial',
};
const FEATURE_ICONS: Record<string, string> = {
  'Files Storage': 'database',
  'Additional Outlets': 'domain-plus',
  'Additional Projects': 'note-plus-outline',
};

type StatusColor = 'info' | 'error' | 'warning' | 'success';

// Web's status chip colour.
const statusColor = (subscription: Subscription): StatusColor => {
  const hasSuccessor = !!subscription.successor;
  if (subscription.days_remaining <= 0) return hasSuccessor ? 'info' : 'error';
  if (subscription.days_remaining < 30) return hasSuccessor ? 'info' : 'warning';
  return 'success';
};

export default function SubscriptionItem({ subscription }: { subscription: Subscription }) {
  const { palette, isDark } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  const code = subscription.currency?.code ?? '';
  const money = (value: number) => currency(value, code);

  const totalModuleRate = subscription.modules.reduce(
    (total: number, module: SubscriptionModuleLine) => total + module.rate,
    0
  );
  const totalAdditionalFeatureRate = subscription.additional_features.reduce(
    (total: number, feature: SubscriptionAdditionalFeature) =>
      total + feature.rate * feature.quantity,
    0
  );

  const statusLabel =
    (t.status as Record<string, string>)[subscription.status.toLowerCase()] || subscription.status;
  // Web: grey.300 / text.secondary for captions, white / black for amounts. Deviation: the
  // theme's text colours, so the card follows the app's palette in both modes.
  const secondary = palette.textSecondary;
  const strong = palette.textPrimary;

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: palette.divider,
          backgroundColor: isDark ? palette.paper : palette.background,
        },
      ]}
    >
      {/* ---------- summary (web AccordionSummary) ---------- */}
      <Pressable
        onPress={() => setExpanded((open) => !open)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={expanded ? t.accessibility.collapse : t.accessibility.expand}
        style={styles.summary}
      >
        <View
          style={[
            styles.expandIcon,
            { borderColor: expanded ? palette.primary : palette.textSecondary },
          ]}
        >
          <Icon
            source={expanded ? 'minus' : 'plus'}
            size={14}
            color={expanded ? palette.primary : palette.textSecondary}
          />
        </View>

        <View style={styles.summaryBody}>
          <View style={styles.row} accessibilityLabel={t.labels.createdOn}>
            <Icon source="calendar-edit" size={16} color={palette.textPrimary} />
            <Text variant="bodySmall">{readableDate(subscription.created_at)}</Text>
          </View>

          <View style={styles.row} accessibilityLabel={t.labels.dateRange}>
            <Icon source="calendar-range" size={16} color={palette.textPrimary} />
            <Text variant="bodySmall" style={styles.flex}>
              {`${readableDate(subscription.start_date, true)} - ${readableDate(subscription.end_date, true)}`}
            </Text>
          </View>

          {subscription.successor ? (
            <View style={styles.row} accessibilityLabel={t.labels.successor}>
              <Icon source="handshake" size={16} color={palette.textPrimary} />
              <Text variant="bodySmall" style={styles.flex}>
                {`${readableDate(subscription.successor.start_date, true)} - ${readableDate(subscription.successor.end_date, true)} - (${subscription.successor.subscriptionNo})`}
              </Text>
            </View>
          ) : null}

          <View style={styles.statusRow}>
            <View
              style={[styles.status, { backgroundColor: palette[statusColor(subscription)] }]}
              accessibilityLabel={`${t.labels.status}: ${statusLabel}`}
            >
              <Text variant="labelSmall" style={styles.statusText}>
                {statusLabel}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>

      {/* ---------- details (web AccordionDetails) ---------- */}
      {expanded ? (
        <View style={styles.details}>
          <Text variant="titleMedium" style={styles.heading}>
            {t.labels.modules}
          </Text>
          {subscription.modules.map((module) => (
            <View key={module.id} style={[styles.tile, { borderColor: palette.divider }]}>
              {MODULE_ICONS[module.name] ? (
                <Icon source={MODULE_ICONS[module.name]} size={30} color={palette.primary} />
              ) : null}
              <View style={styles.flex}>
                <Text style={[styles.bold, { color: strong }]}>{money(module.rate)}</Text>
                <Text variant="bodySmall" style={{ color: secondary }}>
                  {module.name}
                </Text>
              </View>
            </View>
          ))}
          <Text style={[styles.bold, styles.center]}>
            {`${t.labels.modulesMonthlyCost}: ${money(totalModuleRate)}`}
          </Text>

          {subscription.additional_features.length > 0 ? (
            <>
              <Text variant="titleMedium" style={[styles.heading, styles.featuresHeading]}>
                {t.labels.additionalFeatures}
              </Text>
              {subscription.additional_features.map((feature) => (
                <View key={feature.id} style={[styles.tile, { borderColor: palette.divider }]}>
                  {FEATURE_ICONS[feature.feature.name] ? (
                    <Icon
                      source={FEATURE_ICONS[feature.feature.name]}
                      size={30}
                      color={palette.primary}
                    />
                  ) : null}
                  <View style={styles.flex}>
                    <View style={styles.between}>
                      <Text
                        variant="bodySmall"
                        style={{ color: secondary }}
                        accessibilityLabel={`${dictionary.tooltips.monthlyRate}: ${money(feature.rate)}`}
                      >
                        {money(feature.rate)}
                      </Text>
                      <Text
                        variant="bodySmall"
                        style={{ color: secondary }}
                        accessibilityLabel={`${dictionary.tooltips.quantity}: ${feature.quantity} ${feature.feature.unit?.symbol ?? ''}`}
                      >
                        {`${feature.quantity} ${feature.feature.unit?.symbol ?? ''}`}
                      </Text>
                    </View>
                    <View style={styles.centered}>
                      <Text
                        style={[styles.bold, { color: strong }]}
                        accessibilityLabel={`${dictionary.tooltips.amount}: ${money(feature.rate * feature.quantity)}`}
                      >
                        {money(feature.rate * feature.quantity)}
                      </Text>
                      <Text variant="bodySmall" style={{ color: secondary }}>
                        {feature.feature.name}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
              <Text style={[styles.bold, styles.center]}>
                {`${t.labels.featuresMonthlyCost}: ${money(totalAdditionalFeatureRate)}`}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 8, borderTopWidth: 2, padding: 4 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 8, minHeight: 44 },
  expandIcon: {
    borderWidth: 1,
    borderRadius: 4,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  summaryBody: { flex: 1, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  status: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  statusText: { color: '#FFFFFF' },
  details: { padding: 8, gap: 8, marginBottom: 16 },
  heading: { textAlign: 'center' },
  featuresHeading: { paddingTop: 16 },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  flex: { flex: 1 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  centered: { alignItems: 'center' },
  bold: { fontWeight: 'bold' },
  center: { textAlign: 'center', padding: 8 },
});
