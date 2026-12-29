import type { DrawerScreenProps } from '@react-navigation/drawer';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Chip,
  Icon,
  IconButton,
  Portal,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import { rfqsApi } from '../../../../api/modules/procurement/rfqs/services';
import type { RFQQuote, RFQStakeholder } from '../../../../api/modules/procurement/rfqs/types';
import { useAuth } from '../../../../auth/AuthProvider';
import AccessNotice from '../../../../components/common/AccessNotice';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import RFQForm from '../form/RFQForm';
import RFQResponsesForm from '../listItem/form/RFQResponsesForm';
import { EditResponse } from '../listItem/RFQListResponseTab';
import RFQResponseDetails from '../listItem/RFQResponseDetails';
import { rfqHtml } from '../rfqHtml';
import { errorMessage, RfqModal, rfqStatusLabel, useRfqKeys } from '../rfqShared';
import RFQPurchaseOrderForm from './purchases/RFQPurchaseOrderForm';
import type { PurchaseOrderLine } from './purchases/RFQPurchaseOrderItemForm';
import RFQComparisonUI from './RFQComparisonUI';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;
const tips = dictionary.tooltips;

type Props = DrawerScreenProps<DrawerParamList, 'RfqDetail'>;

// One supplier's awarded quotes, waiting for its purchase order (web pendingOrders entry).
type AwardGroup = {
  stakeholder_id: number;
  stakeholder: { id: number; name: string };
  items: PurchaseOrderLine[];
  rfq_id: number;
  order_date: string;
};

type ConfirmState = { type: 'rfq' | 'response'; id: number; name?: string } | null;

// WEB-QUIRK: web's status map spells "cancelled", but RFQs are saved as "canceled", so a
// canceled RFQ keeps the default colour.
const STATUS_STYLE: Record<string, { color: keyof Palette; icon?: string }> = {
  draft: { color: 'textSecondary' },
  pending: { color: 'warning', icon: 'clock-outline' },
  sent: { color: 'info', icon: 'send-outline' },
  responded: { color: 'info', icon: 'reply-outline' },
  awarded: { color: 'success', icon: 'check-circle-outline' },
  cancelled: { color: 'error', icon: 'close-circle-outline' },
};

// Port of live-repo procurement/rfqs/detail/RFQDetail.tsx (route /procurement/rfqs/[id]).
export function RFQDetail({ route, navigation }: Props) {
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const rfqId = Number(route.params?.id);

  if (!organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={extra.access}
        modules={MODULES.PROCUREMENT_AND_SUPPLY}
        iconSize={96}
      />
    );
  }
  if (!checkOrganizationPermission([PERMISSIONS.RFQS_READ, PERMISSIONS.RFQS_EDIT])) {
    return <AccessNotice kind="unauthorized" strings={extra.access} iconSize={96} />;
  }
  // Keyed by id: opening another RFQ starts with fresh tabs, dialogs and selections.
  return <RFQDetailContent key={rfqId} rfqId={rfqId} onBack={() => navigation.navigate('Rfqs')} />;
}

function RFQDetailContent({ rfqId, onBack }: { rfqId: number; onBack: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const keys = useRfqKeys();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'overview' | 'comparison'>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [respondTo, setRespondTo] = useState<RFQStakeholder | null>(null);
  const [viewResponseId, setViewResponseId] = useState<number | null>(null);
  const [editResponseId, setEditResponseId] = useState<number | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [printSupplier, setPrintSupplier] = useState<RFQStakeholder | null>(null);
  const [pendingOrders, setPendingOrders] = useState<AwardGroup[]>([]);
  const [currentOrderIndex, setCurrentOrderIndex] = useState(0);
  const [orderGroup, setOrderGroup] = useState<AwardGroup | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [notice, setNotice] = useState('');

  // ---- Queries (web ['rfq', id] and ['rfqComparison', id]) ----
  const rfqQuery = useQuery({
    queryKey: keys.detail(rfqId),
    queryFn: () => rfqsApi.show(rfqId),
    enabled: !!rfqId,
  });
  const comparisonQuery = useQuery({
    queryKey: keys.comparison(rfqId),
    queryFn: () => rfqsApi.comparison(rfqId),
    enabled: !!rfqId,
  });
  const rfq = rfqQuery.data;
  const comparison = comparisonQuery.data;

  // ---- Delete RFQ / response ----
  const deleteRfq = useMutation({
    mutationFn: (id: number) => rfqsApi.remove(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: keys.list });
      setConfirm(null);
      setNotice(data?.message || extra.list.deleted);
      onBack();
    },
    onError: (error) => {
      setNotice(errorMessage(error, extra.detail.deleteFailed));
      setConfirm(null);
    },
  });
  const deleteResponse = useMutation({
    mutationFn: (id: number) => rfqsApi.removeResponse(id),
    onSuccess: () => {
      setNotice(extra.responses.deleted);
      void queryClient.invalidateQueries({ queryKey: keys.detail(rfqId) });
      void queryClient.invalidateQueries({ queryKey: keys.comparison(rfqId) });
      void queryClient.invalidateQueries({ queryKey: keys.list });
      setConfirm(null);
    },
    onError: (error) => {
      setNotice(errorMessage(error, extra.responses.deleteFailed));
      setConfirm(null);
    },
  });
  const isDeleting = deleteRfq.isPending || deleteResponse.isPending;

  // ---- Award: group the selected quotes by supplier, one purchase order each ----
  const handleAward = (selectedQuotes: Record<number, RFQQuote>) => {
    const groups = Object.entries(selectedQuotes).reduce<AwardGroup[]>((acc, [itemId, quote]) => {
      const comparisonItem = comparison?.items?.find((item) => String(item.id) === String(itemId));
      if (!comparisonItem) return acc;
      const line: PurchaseOrderLine = {
        rfq_response_item_id: quote.id,
        product: comparisonItem.product,
        product_id: comparisonItem.product?.id,
        measurement_unit_id: comparisonItem.measurement_unit?.id,
        // WEB-QUIRK: the full quoted quantity, not the part still unawarded.
        quantity: quote.quantity || comparisonItem.quantity || 0,
        rate: quote.rate || 0,
        vat_percentage: quote.vat_percentage || 0,
      };
      const existing = acc.find((group) => group.stakeholder_id === quote.stakeholder.id);
      if (existing) {
        existing.items.push(line);
      } else {
        acc.push({
          stakeholder_id: quote.stakeholder.id,
          stakeholder: quote.stakeholder,
          items: [line],
          rfq_id: rfqId,
          order_date: dayjs().toISOString(),
        });
      }
      return acc;
    }, []);

    if (groups.length === 0) {
      setNotice(extra.detail.noItemsSelected);
      return;
    }
    setPendingOrders(groups);
    setCurrentOrderIndex(0);
    setOrderGroup(groups[0]);
  };

  // Web handlePurchaseOrderClose: open the next supplier's order, or refresh after the last.
  const closePurchaseOrder = () => {
    setOrderGroup(null);
    if (pendingOrders.length === 0) return;
    const nextIndex = currentOrderIndex + 1;
    if (nextIndex < pendingOrders.length) {
      setCurrentOrderIndex(nextIndex);
      setOrderGroup(pendingOrders[nextIndex]);
    } else {
      setPendingOrders([]);
      setCurrentOrderIndex(0);
      void queryClient.invalidateQueries({ queryKey: keys.detail(rfqId) });
      void queryClient.invalidateQueries({ queryKey: keys.comparison(rfqId) });
    }
  };

  const orderResponse = orderGroup
    ? rfq?.responses?.find(
        (response) => Number(response.stakeholder?.id) === Number(orderGroup.stakeholder_id)
      )
    : undefined;

  const status = STATUS_STYLE[String(rfq?.status ?? '').toLowerCase()] ?? {
    color: 'textSecondary',
  };
  const deadlinePassed = rfq?.response_deadline
    ? dayjs(rfq.response_deadline).isBefore(dayjs())
    : false;

  // ---- Small building blocks ----
  const summaryCard = (icon: string, label: string, value: React.ReactNode) => (
    <View
      key={label}
      style={[styles.summaryCard, { backgroundColor: palette.paper, borderColor: palette.divider }]}
    >
      <View style={styles.inline}>
        <Icon source={icon} size={20} color={palette.primary} />
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {label}
        </Text>
      </View>
      {value}
    </View>
  );
  const sectionTitle = (icon: string, title: string) => (
    <View style={[styles.inline, styles.sectionTitle, { borderColor: palette.divider }]}>
      <Icon source={icon} size={18} color={palette.textPrimary} />
      <Text style={[styles.sectionText, { color: palette.textPrimary }]}>{title}</Text>
    </View>
  );
  const emptyText = (message: string) => (
    <Text style={[styles.empty, { color: palette.textSecondary }]}>{message}</Text>
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* ---- Header ---- */}
        <View style={styles.header}>
          <IconButton icon="arrow-left" accessibilityLabel={tips.backToRfqs} onPress={onBack} />
          <Text style={[styles.heading, { color: palette.textPrimary }]} numberOfLines={2}>
            {rfq?.rfqNo || extra.detail.titleFallback}
          </Text>
          {rfq ? (
            <Chip
              // Paper colours a named chip icon with the primary colour whatever the chip's
              // background, so the icon is drawn here in the text's colour.
              icon={({ size }) => (
                <Icon source={status.icon} size={size} color={palette.primaryContrast} />
              )}
              style={{ backgroundColor: palette[status.color] }}
              textStyle={{ color: palette.primaryContrast }}
              accessibilityLabel={`${tips.rfqStatus}: ${rfqStatusLabel(rfq.status || 'Draft')}`}
            >
              {rfqStatusLabel(rfq.status || 'Draft')}
            </Chip>
          ) : null}
        </View>
        <View style={styles.headerActions}>
          {rfq?.stakeholders?.length ? (
            <Button
              mode="outlined"
              icon="printer-outline"
              compact
              onPress={() => {
                setPrintSupplier(null);
                setPrintOpen(true);
              }}
            >
              {extra.detail.print}
            </Button>
          ) : null}
          {checkOrganizationPermission(PERMISSIONS.RFQS_EDIT) ? (
            <Button
              mode="outlined"
              icon="pencil-outline"
              compact
              disabled={!rfq}
              onPress={() => setEditOpen(true)}
            >
              {extra.detail.edit}
            </Button>
          ) : null}
          {checkOrganizationPermission(PERMISSIONS.RFQS_DELETE) ? (
            <Button
              mode="outlined"
              icon="delete-outline"
              compact
              textColor={palette.error}
              style={{ borderColor: palette.error }}
              disabled={isDeleting || !rfq}
              onPress={() => rfq?.id && setConfirm({ type: 'rfq', id: rfq.id })}
            >
              {extra.detail.delete}
            </Button>
          ) : null}
        </View>

        {/* ---- Summary cards ---- */}
        {rfqQuery.isLoading ? (
          <View style={styles.summaryGrid}>
            {[1, 2, 3, 4].map((index) => (
              <View
                key={index}
                style={[
                  styles.summaryCard,
                  { backgroundColor: palette.paper, borderColor: palette.divider },
                ]}
              >
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {extra.detail.loading}
                </Text>
              </View>
            ))}
          </View>
        ) : rfq ? (
          <View style={styles.summaryGrid}>
            {summaryCard(
              'package-variant-closed',
              extra.detail.items,
              <Text style={[styles.count, { color: palette.textPrimary }]}>
                {rfq.items?.length || 0}
              </Text>
            )}
            {summaryCard(
              'account-group-outline',
              extra.detail.suppliers,
              <Text style={[styles.count, { color: palette.textPrimary }]}>
                {rfq.stakeholders?.length || 0}
              </Text>
            )}
            {summaryCard(
              'reply-outline',
              extra.detail.responses,
              <Text style={[styles.count, { color: palette.textPrimary }]}>
                {rfq.responses?.length || 0}
              </Text>
            )}
            {summaryCard(
              'calendar-outline',
              extra.detail.deadline,
              <Text style={[styles.strong, { color: palette.textPrimary }]}>
                {rfq.response_deadline
                  ? readableDate(rfq.response_deadline)
                  : extra.detail.notAvailable}
              </Text>
            )}
          </View>
        ) : rfqQuery.isError ? (
          <ErrorState error={rfqQuery.error} onRetry={() => void rfqQuery.refetch()} />
        ) : null}

        {/* ---- Tabs ---- */}
        <SegmentedButtons
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as 'overview' | 'comparison')}
          buttons={[
            { value: 'overview', label: extra.detail.overview },
            { value: 'comparison', label: extra.detail.comparison },
          ]}
        />

        {activeTab === 'overview' && rfq ? (
          <View style={styles.sections}>
            {/* RFQ date and response deadline */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.paper, borderColor: palette.divider },
              ]}
            >
              <View style={styles.inline}>
                <Icon source="calendar-outline" size={18} color={palette.primary} />
                <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
                  {t.form.rfqDate}
                </Text>
              </View>
              <Text style={{ color: palette.textPrimary }}>
                {rfq.rfq_date ? readableDate(rfq.rfq_date) : extra.detail.notAvailable}
              </Text>
              {rfq.reference ? (
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {format(extra.detail.referenceLine, { reference: rfq.reference })}
                </Text>
              ) : null}
            </View>
            <View
              style={[
                styles.card,
                { backgroundColor: palette.paper, borderColor: palette.divider },
              ]}
            >
              <View style={styles.inline}>
                <Icon source="calendar-outline" size={18} color={palette.error} />
                <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
                  {t.form.responseDeadline}
                </Text>
              </View>
              <Text
                style={[
                  styles.strong,
                  { color: deadlinePassed ? palette.error : palette.textPrimary },
                ]}
              >
                {rfq.response_deadline
                  ? readableDate(rfq.response_deadline)
                  : extra.detail.notAvailable}
              </Text>
              {rfq.response_deadline ? (
                <View style={styles.inline}>
                  <Icon
                    source={deadlinePassed ? 'alert-outline' : 'calendar-clock'}
                    size={14}
                    color={deadlinePassed ? palette.error : palette.textSecondary}
                  />
                  <Text
                    variant="bodySmall"
                    style={{ color: deadlinePassed ? palette.error : palette.textSecondary }}
                  >
                    {deadlinePassed
                      ? extra.detail.deadlinePassed
                      : format(extra.detail.daysRemaining, {
                          // WEB-QUIRK: dayjs diff truncates, so 1.9 days shows as 1.
                          days: Math.ceil(dayjs(rfq.response_deadline).diff(dayjs(), 'days')),
                        })}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Invited suppliers */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.paper, borderColor: palette.divider },
              ]}
            >
              {sectionTitle(
                'account-group-outline',
                format(extra.detail.invitedSuppliersCount, {
                  count: rfq.stakeholders?.length || 0,
                })
              )}
              {(rfq.stakeholders ?? []).map((stakeholder) => {
                const hasResponded = rfq.responses?.some(
                  (response) => Number(response?.stakeholder?.id) === Number(stakeholder.id)
                );
                return (
                  <Pressable
                    key={stakeholder.id}
                    disabled={hasResponded}
                    onPress={() => setRespondTo(stakeholder)}
                    accessibilityRole={hasResponded ? undefined : 'button'}
                    style={[styles.supplierRow, { borderColor: palette.divider }]}
                  >
                    <View style={styles.supplierInfo}>
                      <Text style={{ color: palette.textPrimary }}>{stakeholder.name}</Text>
                      <Chip
                        compact
                        // Paper colours a named chip icon with the primary colour whatever the
                        // chip's background, so the icon is drawn here in the text's colour.
                        icon={({ size }) => (
                          <Icon
                            source={hasResponded ? 'check-circle-outline' : 'clock-outline'}
                            size={size}
                            color={palette.primaryContrast}
                          />
                        )}
                        style={{
                          backgroundColor: hasResponded ? palette.success : palette.warning,
                        }}
                        textStyle={[styles.smallChip, { color: palette.primaryContrast }]}
                      >
                        {hasResponded ? extra.detail.responded : extra.detail.pending}
                      </Chip>
                    </View>
                    {!hasResponded ? (
                      <Button
                        compact
                        icon="reply-outline"
                        onPress={() => setRespondTo(stakeholder)}
                      >
                        {extra.detail.respond}
                      </Button>
                    ) : null}
                  </Pressable>
                );
              })}
              {!rfq.stakeholders?.length ? emptyText(extra.detail.noSuppliers) : null}
            </View>

            {/* Items */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.paper, borderColor: palette.divider },
              ]}
            >
              {sectionTitle(
                'package-variant-closed',
                format(extra.detail.itemsCount, { count: rfq.items?.length || 0 })
              )}
              {rfq.items?.length ? (
                <View style={[styles.tableRow, { borderColor: palette.divider }]}>
                  <Text style={[styles.serial, styles.th, { color: palette.textSecondary }]}>
                    {extra.responses.sn}
                  </Text>
                  <Text style={[styles.flex, styles.th, { color: palette.textSecondary }]}>
                    {extra.detail.item}
                  </Text>
                  <Text style={[styles.qty, styles.th, { color: palette.textSecondary }]}>
                    {t.common.quantity}
                  </Text>
                  <Text style={[styles.unit, styles.th, { color: palette.textSecondary }]}>
                    {t.common.unit}
                  </Text>
                </View>
              ) : null}
              {(rfq.items ?? []).map((item, index) => (
                <View
                  key={`${item.id || index}`}
                  style={[styles.tableRow, { borderColor: palette.divider }]}
                >
                  <Text style={[styles.serial, { color: palette.textPrimary }]}>{index + 1}</Text>
                  <Text style={[styles.flex, { color: palette.textPrimary }]}>
                    {item.product?.item_name || item.product?.name || extra.detail.item}
                  </Text>
                  <Text style={[styles.qty, { color: palette.textPrimary }]}>{item.quantity}</Text>
                  <Text style={[styles.unit, { color: palette.textPrimary }]}>
                    {item.unit_symbol || item.measurement_unit?.symbol || '-'}
                  </Text>
                </View>
              ))}
              {!rfq.items?.length ? emptyText(extra.detail.noItems) : null}
            </View>

            {/* Responses */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.paper, borderColor: palette.divider },
              ]}
            >
              {sectionTitle(
                'reply-outline',
                format(extra.detail.responsesCount, { count: rfq.responses?.length || 0 })
              )}
              {(rfq.responses ?? []).map((response, index) => (
                <View
                  key={response.id ?? index}
                  style={[styles.responseCard, { borderColor: palette.divider }]}
                >
                  <View style={styles.flex}>
                    <Text style={{ color: palette.textPrimary }}>{response.stakeholder?.name}</Text>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {response.currency?.code}
                    </Text>
                    <View style={styles.inline}>
                      <Icon source="calendar-outline" size={14} color={palette.textSecondary} />
                      <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                        {format(extra.detail.responseOn, {
                          date: readableDate(response.response_date),
                        })}
                      </Text>
                    </View>
                    <View style={styles.inline}>
                      <Icon source="calendar-outline" size={14} color={palette.textSecondary} />
                      <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                        {format(extra.detail.validityOn, {
                          date: readableDate(response.validity_date),
                        })}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.responseActions}>
                    <IconButton
                      icon="eye-outline"
                      size={20}
                      accessibilityLabel={tips.viewResponse}
                      onPress={() => response.id && setViewResponseId(response.id)}
                    />
                    {/* WEB-QUIRK: the RFQ page does not check RFQs:Edit / RFQs:Delete here
                        (the list's Responses tab does). */}
                    {!response.has_purchase_orders ? (
                      <IconButton
                        icon="pencil-outline"
                        size={20}
                        accessibilityLabel={tips.editResponse}
                        onPress={() => response.id && setEditResponseId(response.id)}
                      />
                    ) : null}
                    {!response.has_purchase_orders ? (
                      <IconButton
                        icon="delete-outline"
                        size={20}
                        iconColor={palette.error}
                        disabled={isDeleting}
                        accessibilityLabel={tips.deleteResponse}
                        onPress={() =>
                          response.id &&
                          setConfirm({
                            type: 'response',
                            id: response.id,
                            name: response.stakeholder?.name,
                          })
                        }
                      />
                    ) : (
                      <Chip
                        compact
                        mode="outlined"
                        style={{ borderColor: palette.success }}
                        textStyle={[styles.smallChip, { color: palette.success }]}
                        accessibilityHint={tips.thisResponseHasAlreadyBeenUsed}
                      >
                        {extra.responses.ordered}
                      </Chip>
                    )}
                  </View>
                </View>
              ))}
              {!rfq.responses?.length ? emptyText(extra.detail.noResponses) : null}
            </View>
          </View>
        ) : null}

        {activeTab === 'comparison' ? (
          comparison ? (
            <RFQComparisonUI
              comparison={comparison}
              rfqDetails={rfq}
              onAward={handleAward}
              canAward={checkOrganizationPermission(PERMISSIONS.PURCHASES_CREATE)}
            />
          ) : comparisonQuery.isError ? (
            <ErrorState
              error={comparisonQuery.error}
              onRetry={() => void comparisonQuery.refetch()}
            />
          ) : (
            <ActivityIndicator />
          )
        ) : null}
      </ScrollView>

      {/* ---- Dialogs ---- */}
      {editOpen && rfq ? (
        <RFQForm rfq={rfq} onDismiss={() => setEditOpen(false)} onSaved={setNotice} />
      ) : null}

      {respondTo && rfq ? (
        <RFQResponsesForm
          rfqDetails={rfq}
          rfqId={rfqId}
          preselectedStakeholder={respondTo}
          onDismiss={() => setRespondTo(null)}
          onSaved={setNotice}
        />
      ) : null}

      {editResponseId && rfq ? (
        <EditResponse
          responseId={editResponseId}
          details={rfq}
          rfqId={rfqId}
          onDismiss={() => setEditResponseId(null)}
          onSaved={setNotice}
        />
      ) : null}

      {viewResponseId ? (
        <RFQResponseDetails responseId={viewResponseId} onDismiss={() => setViewResponseId(null)} />
      ) : null}

      {orderGroup ? (
        <RFQPurchaseOrderForm
          key={orderGroup.stakeholder_id}
          order={{
            stakeholder_id: orderGroup.stakeholder_id,
            stakeholder: orderGroup.stakeholder,
            items: orderGroup.items,
            rfq_id: rfqId,
            order_date: orderGroup.order_date,
            currency_id: orderResponse?.currency?.id || 1,
            exchange_rate: orderResponse?.exchange_rate || 1,
          }}
          rfqDetails={rfq}
          rfqId={rfqId}
          onDismiss={closePurchaseOrder}
          onSaved={(message) => message && setNotice(message)}
        />
      ) : null}

      {/* Print: pick a supplier, then that supplier's copy. */}
      {printOpen && !printSupplier ? (
        <RfqModal
          title={extra.detail.selectSupplier}
          closeLabel={extra.detail.close}
          onDismiss={() => setPrintOpen(false)}
          footer={<Button onPress={() => setPrintOpen(false)}>{extra.detail.close}</Button>}
        >
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {extra.detail.eachSupplier}
          </Text>
          {(rfq?.stakeholders ?? []).map((stakeholder) => (
            <View
              key={stakeholder.id}
              style={[
                styles.supplierRow,
                { borderColor: palette.divider, backgroundColor: palette.paper },
              ]}
            >
              <Text style={[styles.flex, { color: palette.textPrimary }]}>{stakeholder.name}</Text>
              <Button
                mode="outlined"
                compact
                icon="printer-outline"
                onPress={() => setPrintSupplier(stakeholder)}
              >
                {extra.detail.viewDownload}
              </Button>
            </View>
          ))}
        </RfqModal>
      ) : null}
      {printOpen && printSupplier && rfq && organization ? (
        <DocumentViewer
          title={format(extra.detail.rfqFor, { name: printSupplier.name })}
          fileName={`${rfq.rfqNo} - ${printSupplier.name}`}
          html={rfqHtml(rfq, printSupplier, organization)}
          onDismiss={() => {
            setPrintOpen(false);
            setPrintSupplier(null);
          }}
          toolbar={
            <View style={styles.viewerToolbar}>
              <Button icon="arrow-left" compact onPress={() => setPrintSupplier(null)}>
                {extra.detail.backToSuppliers}
              </Button>
            </View>
          }
        />
      ) : null}

      <ConfirmDialog
        visible={!!confirm}
        title={confirm?.type === 'rfq' ? extra.detail.deleteRfqTitle : extra.responses.deleteTitle}
        message={
          confirm?.type === 'rfq'
            ? format(extra.detail.deleteRfqMessage, { rfqNo: rfq?.rfqNo ?? '' })
            : format(extra.responses.deleteMessage, {
                name: confirm?.name || extra.responses.thisSupplier,
              })
        }
        confirming={isDeleting}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.type === 'rfq') deleteRfq.mutate(confirm.id);
          else deleteResponse.mutate(confirm.id);
        }}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  heading: { fontFamily: fonts.bold, fontSize: 20, flexShrink: 1 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: {
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontFamily: fonts.bold, fontSize: 24, paddingLeft: 26 },
  strong: { fontFamily: fonts.semiBold },
  sections: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  sectionTitle: { borderBottomWidth: 1, paddingBottom: 8 },
  sectionText: { fontFamily: fonts.semiBold, fontSize: 16 },
  empty: { textAlign: 'center', paddingVertical: 12 },
  supplierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  supplierInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  smallChip: { fontSize: 11 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingVertical: 6,
    gap: 6,
  },
  th: { fontFamily: fonts.semiBold, fontSize: 12 },
  serial: { width: 32 },
  flex: { flex: 1 },
  qty: { width: 72, textAlign: 'right' },
  unit: { width: 56 },
  responseCard: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  responseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    maxWidth: '45%',
  },
  viewerToolbar: { flexDirection: 'row', paddingHorizontal: 8, paddingVertical: 4 },
});
