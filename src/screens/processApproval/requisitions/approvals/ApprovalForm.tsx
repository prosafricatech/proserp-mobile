import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Card,
  Divider,
  HelperText,
  IconButton,
  Menu,
  Modal,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import {
  requisitionsApi,
  type ApprovalPayload,
  type Requisition,
  type RequisitionApproval,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { pendingApprovalCountsKey } from '../../pendingApprovals/usePendingApprovalCounts';
import ApprovalLedgerItems from './ApprovalLedgerItems';
import ApprovalProductItems from './ApprovalProductItems';
import {
  additionalCostsPayload,
  approvalFlags,
  approvalGrandTotal,
  approvalSchema,
  collectErrors,
  flattenLedgerItems,
  initialAdditionalCosts,
  initialLedgerItems,
  initialProductItems,
  ledgerItemsForValidation,
  productItemsPayload,
  type ApprovalErrors,
} from './approvalState';

const t = dictionary.processApproval.form;
const a = t.approval;

type SubmitType = ApprovalPayload['submit_type'];

type Props = {
  requisition: Requisition;
  // The approval the new action builds on (next level), or the one being edited.
  approval?: RequisitionApproval;
  isEdit?: boolean;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo listItem/tabs/form/ApprovalForm.tsx as a full-screen form: the header
// facts, approval and required dates, previous remarks, every line editable in place, and
// Approve with Hold / Reject / Return to an earlier level behind a menu.
export default function ApprovalForm({
  requisition,
  approval,
  isEdit = false,
  onDismiss,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const flags = approvalFlags(requisition);
  const isFinal = !!(isEdit ? approval?.is_final === 1 : requisition.next_approval_level?.is_final);

  // ---------- lines, kept in state like web ----------
  const [initialProducts] = useState(() => initialProductItems(requisition, approval));
  const [initialLedgers] = useState(() => initialLedgerItems(requisition, approval));
  const [products, setProducts] = useState(initialProducts);
  const [ledgers, setLedgers] = useState(initialLedgers);
  const [costs, setCosts] = useState(() => initialAdditionalCosts(requisition, approval));
  const sourceCount = (approval?.items || requisition.items || []).length;

  // ---------- header fields ----------
  const [approvalDate, setApprovalDate] = useState(() => dayjs().toISOString());
  const [dateRequired, setDateRequired] = useState(() =>
    requisition.date_required ? dayjs(requisition.date_required).toISOString() : ''
  );
  // A new action starts with blank remarks; the earlier ones are shown read-only above.
  const [remarks, setRemarks] = useState(isEdit ? approval?.remarks || '' : '');
  const [imprestLedgerId, setImprestLedgerId] = useState<number | null>(
    flags.isMaterial || flags.isImprest ? approval?.imprest_ledger?.id || null : null
  );
  const [activeTab, setActiveTab] = useState<'products' | 'costs'>('products');
  const [menuOpen, setMenuOpen] = useState(false);
  const [returnMode, setReturnMode] = useState(false);
  const [returnTarget, setReturnTarget] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const hasImprestFulfillment =
    flags.isMaterial && products.some((item) => item.fulfillment_type === 'IMPREST');
  const effectiveImprestLedgerId =
    flags.isMaterial && !hasImprestFulfillment ? null : imprestLedgerId;

  const minApprovalDate = checkOrganizationPermission(PERMISSIONS.APPROVAL_BACKDATE)
    ? dayjs(requisition.requisition_date).toISOString()
    : dayjs().startOf('day').toISOString();
  const maxApprovalDate = checkOrganizationPermission(PERMISSIONS.APPROVAL_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  // ---------- options ----------
  const creatorLedgersQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'creatorLedgers', requisition.creator?.id],
    queryFn: () => requisitionsApi.userLedgers(requisition.creator!.id!),
    enabled: flags.isMaterial && !!requisition.creator?.id,
  });
  const imprestLedgerOptions = (creatorLedgersQuery.data ?? [])
    .filter((item) => ['imprest', ''].includes(String(item.type || '').toLowerCase()))
    .map((item) => ({
      value: String(item.ledger_id || item.ledger?.id || item.id),
      label: item.ledger?.name || item.name || a.unknownImprestLedger,
    }));

  // Return is not offered for leave requests, which approve differently.
  const canReturn = !flags.isLeave;
  const levelsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvalLevels', requisition.approval_chain?.id],
    queryFn: () => requisitionsApi.approvalChainLevels(requisition.approval_chain!.id!),
    enabled: canReturn && !!requisition.approval_chain?.id,
  });
  const actingLevelId = isEdit
    ? approval?.approval_chain_level_id
    : requisition.next_approval_level?.id;
  const actingPosition = levelsQuery.data?.find(
    (level) => level.id === actingLevelId
  )?.position_index;
  const returnOptions = [
    { value: 'requester', label: a.requester },
    ...(actingPosition === undefined
      ? []
      : (levelsQuery.data ?? [])
          .filter((level) => level.position_index < actingPosition)
          .sort((x, y) => x.position_index - y.position_index)
          .map((level) => ({
            value: String(level.id),
            label: `${level.label ?? ''}${level.role?.name ? ` — ${level.role.name}` : ''}`,
          }))),
  ];

  // ---------- values, validation ----------
  const productPayload = productItemsPayload(flags, products);
  const ledgerValues = ledgerItemsForValidation(ledgers);
  const costPayload = additionalCostsPayload(costs);
  const values = {
    approval_date: approvalDate,
    date_required: dateRequired,
    product_items: flags.isPurchase || flags.isMaterial ? productPayload : [],
    imprest_ledger_id: effectiveImprestLedgerId,
    additional_costs: flags.isPurchase ? costPayload : [],
    ledger_items: !flags.isPurchase && !flags.isMaterial && !flags.isLeave ? ledgerValues : [],
  };
  const schema = approvalSchema(flags, isFinal, hasImprestFulfillment);
  const validate = (): ApprovalErrors => {
    try {
      schema.validateSync(values, { abortEarly: false });
      return {};
    } catch (error) {
      return collectErrors(error);
    }
  };
  // Like web's shouldValidate, errors stay live once the user has tried to submit.
  const errors: ApprovalErrors = submitted ? validate() : {};

  const grandTotal = useMemo(
    () => approvalGrandTotal(flags, products, ledgers, costs),
    // flags derive from the requisition, which does not change while the form is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, ledgers, costs]
  );

  // ---------- mutation ----------
  const mutation = useMutation({
    mutationFn: (payload: ApprovalPayload) =>
      isEdit && approval
        ? requisitionsApi.updateApproval(approval.id, payload)
        : requisitionsApi.approve(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisitions'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisition'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvalDetails'],
      });
      void queryClient.invalidateQueries({ queryKey: pendingApprovalCountsKey(organizationId) });
      onNotice(data?.message ?? dictionary.processApproval.approved);
      onDismiss();
    },
    onError: (error) => onNotice(getErrorMessage(error, dictionary.processApproval.failed)),
  });

  const base = {
    id: approval?.id,
    requisition_id: requisition.id,
    approval_date: approvalDate,
    date_required: dateRequired,
    chain_level_id:
      (isEdit ? approval?.approval_chain_level_id : requisition.next_approval_level?.id) ?? 0,
    remarks,
  };

  const submit = (submitType: SubmitType) => {
    setSubmitted(true);
    if (Object.keys(validate()).length) return;
    mutation.mutate({
      ...base,
      process_type: requisition.approval_chain?.process_type,
      submit_type: submitType,
      product_items: flags.isPurchase || flags.isMaterial ? productPayload : undefined,
      additional_costs: flags.isPurchase ? costPayload : undefined,
      imprest_ledger_id:
        flags.isMaterial && hasImprestFulfillment ? effectiveImprestLedgerId : undefined,
      ledger_items:
        !flags.isPurchase && !flags.isMaterial && !flags.isLeave
          ? flattenLedgerItems(ledgerValues)
          : [],
    });
  };

  // A return is an instruction, not a decision: it carries no lines, so the line rules
  // are skipped. It needs a target and remarks.
  const canConfirmReturn = returnTarget !== '' && !!remarks.trim();
  const submitReturn = () => {
    if (!canConfirmReturn) return;
    mutation.mutate({
      ...base,
      submit_type: 'returned',
      returned_to_level_id: returnTarget === 'requester' ? null : Number(returnTarget),
    });
  };

  // ---------- read-only context ----------
  const previousRemarks = approval?.remarks || requisition.remarks || '';
  const previousRemarksLabel = approval
    ? approval.status_label || a.previousRemarks
    : requisition.creator?.name
      ? a.requesterRemarksWithName.replace('{name}', requisition.creator.name)
      : a.requesterRemarks;

  const title = isEdit ? a.titleEdit : flags.isImprest ? a.titleApproveImprest : a.titleApprove;
  const busy = mutation.isPending;
  const showDecision = !flags.isPurchase || activeTab === 'costs';

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action icon="close" accessibilityLabel={a.cancel} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <View style={styles.facts}>
              <Fact label={a.requisitionDate} value={readableDate(requisition.requisition_date)} />
              <Fact label={a.currency} value={requisition.currency?.name ?? ''} />
              <Fact label={a.costCenter} value={requisition.cost_center?.name || '-'} />
              <Fact
                label={a.grandTotal}
                value={Number(grandTotal || 0).toLocaleString('en-US', {
                  style: 'currency',
                  currency: requisition.currency?.code || 'USD',
                })}
              />
              {flags.isImprest && requisition.imprest_ledger ? (
                <Fact
                  label={a.imprestLedgerWithName.replace(
                    '{name}',
                    requisition.imprest_ledger.name ?? ''
                  )}
                  value={
                    requisition.imprest_ledger_balance
                      ? `${a.balance.replace(
                          '{balance}',
                          requisition.imprest_ledger_balance.amount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        )} ${requisition.imprest_ledger_balance.side}`
                      : '-'
                  }
                />
              ) : null}
            </View>

            <DateTimeInput
              label={a.approvalDate}
              value={approvalDate}
              minDate={minApprovalDate}
              maxDate={maxApprovalDate}
              error={errors.approval_date}
              onChange={(value) => value && setApprovalDate(value)}
            />
            <DateTimeInput
              label={a.dateRequired}
              value={dateRequired || null}
              minDate={approvalDate || requisition.requisition_date}
              error={errors.date_required}
              onChange={(value) => value && setDateRequired(value)}
            />

            {!isEdit && previousRemarks ? (
              <Card mode="outlined" style={{ borderColor: palette.info }}>
                <Card.Content style={styles.previous}>
                  <View style={styles.flex}>
                    <Text variant="labelMedium">{previousRemarksLabel}</Text>
                    <Text variant="bodyMedium">{previousRemarks}</Text>
                  </View>
                  <IconButton
                    icon="content-copy"
                    size={18}
                    accessibilityLabel={t.tooltips.copyIntoMyRemarks}
                    onPress={() => setRemarks(previousRemarks)}
                  />
                </Card.Content>
              </Card>
            ) : null}

            <TextInput
              mode="outlined"
              label={t.common.remarks}
              value={remarks}
              onChangeText={setRemarks}
              multiline
              numberOfLines={2}
              style={{ backgroundColor: palette.paper }}
            />

            <Divider style={styles.divider} />

            {flags.isPurchase ? (
              <>
                <SegmentedButtons
                  value={activeTab}
                  onValueChange={(value) => setActiveTab(value as 'products' | 'costs')}
                  buttons={[
                    { value: 'products', label: a.tabProducts },
                    { value: 'costs', label: a.tabAdditionalCosts },
                  ]}
                />
                {activeTab === 'products' ? (
                  <ApprovalProductItems
                    items={products}
                    initialItems={initialProducts}
                    sourceCount={sourceCount}
                    errors={errors}
                    onChange={setProducts}
                  />
                ) : costs.length ? (
                  costs.map((cost, index) => (
                    <View key={cost.id ?? index} style={styles.cost}>
                      <Text variant="bodyMedium">
                        {`${index + 1}. ${cost.credit_ledger_name || cost.name || ''}`}
                      </Text>
                      {cost.reference ? (
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {`Ref: ${cost.reference}`}
                        </Text>
                      ) : null}
                      <NumberInput
                        label={t.common.amount}
                        value={cost.amount}
                        error={errors[`additional_costs[${index}].amount`]}
                        onChange={(value) =>
                          setCosts((current) =>
                            current.map((item, i) =>
                              i === index ? { ...item, amount: value ?? 0 } : item
                            )
                          )
                        }
                      />
                    </View>
                  ))
                ) : (
                  <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                    {a.noAdditionalCosts}
                  </Text>
                )}
              </>
            ) : flags.isMaterial ? (
              <>
                {hasImprestFulfillment ? (
                  <SelectInput
                    label={a.imprestLedger}
                    options={imprestLedgerOptions}
                    value={imprestLedgerId ? String(imprestLedgerId) : ''}
                    error={errors.imprest_ledger_id}
                    onChange={(option) => setImprestLedgerId(Number(option.value))}
                  />
                ) : null}
                <ApprovalProductItems
                  items={products}
                  initialItems={initialProducts}
                  sourceCount={sourceCount}
                  errors={errors}
                  isMaterialMode
                  onChange={setProducts}
                />
              </>
            ) : (
              <ApprovalLedgerItems
                items={ledgers}
                initialItems={initialLedgers}
                sourceCount={sourceCount}
                errors={errors}
                isPaymentType={flags.isPayment}
                onChange={setLedgers}
              />
            )}
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            {returnMode ? (
              <>
                <View style={styles.returnTarget}>
                  <SelectInput
                    label={a.sendBackTo}
                    options={returnOptions}
                    value={returnTarget}
                    onChange={(option) => setReturnTarget(option.value)}
                  />
                  {!remarks.trim() ? (
                    <HelperText type="info" visible>
                      {a.remarksRequiredOnReturn}
                    </HelperText>
                  ) : null}
                </View>
                <View style={styles.buttons}>
                  <Button onPress={() => setReturnMode(false)}>{a.cancel}</Button>
                  <Button
                    mode="contained"
                    buttonColor={palette.warning}
                    loading={busy}
                    disabled={!canConfirmReturn || busy}
                    onPress={submitReturn}
                  >
                    {a.confirmReturn}
                  </Button>
                </View>
              </>
            ) : (
              <View style={styles.buttons}>
                <Button onPress={onDismiss}>{a.cancel}</Button>
                {flags.isPurchase && activeTab === 'products' ? (
                  <Button mode="outlined" onPress={() => setActiveTab('costs')}>
                    {a.next}
                  </Button>
                ) : null}
                {flags.isPurchase && activeTab === 'costs' ? (
                  <Button mode="outlined" onPress={() => setActiveTab('products')}>
                    {a.prev}
                  </Button>
                ) : null}
                {showDecision ? (
                  <View style={styles.split}>
                    <Button
                      mode="contained"
                      icon="check-circle-outline"
                      buttonColor={palette.success}
                      loading={busy}
                      disabled={busy}
                      onPress={() => submit('approved')}
                      style={styles.approve}
                    >
                      {a.approve}
                    </Button>
                    <Menu
                      visible={menuOpen}
                      onDismiss={() => setMenuOpen(false)}
                      anchor={
                        <IconButton
                          icon="menu-down"
                          mode="contained"
                          containerColor={palette.success}
                          iconColor="#fff"
                          disabled={busy}
                          accessibilityLabel={t.approvalExtra.moreActions}
                          onPress={() => setMenuOpen(true)}
                        />
                      }
                    >
                      <Menu.Item
                        leadingIcon="pause-circle-outline"
                        title={a.hold}
                        onPress={() => {
                          setMenuOpen(false);
                          submit('on hold');
                        }}
                      />
                      <Menu.Item
                        leadingIcon="close-circle-outline"
                        title={a.reject}
                        titleStyle={{ color: palette.error }}
                        onPress={() => {
                          setMenuOpen(false);
                          submit('rejected');
                        }}
                      />
                      {canReturn ? (
                        <>
                          <Divider />
                          <Menu.Item
                            leadingIcon="undo"
                            title={a.returnToEarlierLevel}
                            titleStyle={{ color: palette.warning }}
                            disabled={levelsQuery.isLoading}
                            onPress={() => {
                              setMenuOpen(false);
                              setReturnMode(true);
                            }}
                          />
                        </>
                      ) : null}
                    </Menu>
                  </View>
                ) : null}
              </View>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.fact, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text variant="bodyMedium">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 10, paddingBottom: 32 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 8, padding: 10 },
  previous: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  divider: { marginVertical: 4 },
  cost: { gap: 6 },
  footer: { borderTopWidth: 1, padding: 12, gap: 8 },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  returnTarget: { gap: 0 },
  split: { flexDirection: 'row', alignItems: 'center' },
  approve: { borderTopRightRadius: 0, borderBottomRightRadius: 0 },
});
