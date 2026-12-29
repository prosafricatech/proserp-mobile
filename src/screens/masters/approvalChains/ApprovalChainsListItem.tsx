import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Card, Chip, Divider, IconButton, Text } from 'react-native-paper';
import {
  approvalChainsApi,
  type ApprovalChain,
  type ApprovalChainLevel,
  type ApprovalChainStatus,
} from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { DEPARTMENT_SCOPABLE_PROCESS_TYPES } from '../../../constants/processTypes';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ApprovalChainLevelDialog from './ApprovalChainLevelDialog';
import ApprovalStatusSelector from './ApprovalStatusSelector';
import EditChainDialog from './EditChainDialog';

const t = dictionary.approvalChains;

type Confirm =
  | { kind: 'activateChain' }
  | { kind: 'deactivateChain' }
  | { kind: 'activateLevel'; level: ApprovalChainLevel }
  | { kind: 'deactivateLevel'; level: ApprovalChainLevel };

const errorMessage = (error: unknown) =>
  isAxiosError(error)
    ? (error.response?.data as { message?: string } | undefined)?.message
    : undefined;

type Props = {
  approvalChain: ApprovalChain;
  onNotice: (message: string) => void;
};

// Port of live-repo ApprovalChainsListItem + ApprovalChainsListItemAction + ApprovalChainLevels.
export default function ApprovalChainsListItem({ approvalChain, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [levelStatus, setLevelStatus] = useState<ApprovalChainStatus>('Active');
  const [editingChain, setEditingChain] = useState(false);
  const [levelDialog, setLevelDialog] = useState<{ level?: ApprovalChainLevel } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const isActive = approvalChain.status === 'active';

  const levelsQuery = useQuery({
    queryKey: ['approvalChains', organizationId, 'levels', approvalChain.id, levelStatus],
    queryFn: () => approvalChainsApi.levels(approvalChain.id, levelStatus),
    enabled: expanded,
  });
  const levels = levelsQuery.data ?? [];

  // ---------- chain and level status changes ----------
  const chainMutation = useMutation({
    mutationFn: (kind: 'activate' | 'deactivate') =>
      kind === 'activate'
        ? approvalChainsApi.activate(approvalChain)
        : approvalChainsApi.deactivate(approvalChain.id),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ['approvalChains', organizationId] });
    },
    onError: (_error, kind) =>
      onNotice(kind === 'activate' ? t.activateFailed : t.deactivateFailed),
    onSettled: () => setConfirm(null),
  });
  const levelMutation = useMutation({
    mutationFn: ({
      kind,
      level,
    }: {
      kind: 'activate' | 'deactivate';
      level: ApprovalChainLevel;
    }) =>
      kind === 'activate'
        ? approvalChainsApi.activateLevel(level)
        : approvalChainsApi.deactivateLevel(level.id!),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      void queryClient.invalidateQueries({
        queryKey: ['approvalChains', organizationId, 'levels'],
      });
    },
    onError: (error) => onNotice(errorMessage(error) || t.errorOccurred),
    onSettled: () => setConfirm(null),
  });

  const runConfirm = () => {
    if (!confirm) return;
    if (confirm.kind === 'activateChain') chainMutation.mutate('activate');
    else if (confirm.kind === 'deactivateChain') chainMutation.mutate('deactivate');
    else if (confirm.kind === 'activateLevel')
      levelMutation.mutate({ kind: 'activate', level: confirm.level });
    else levelMutation.mutate({ kind: 'deactivate', level: confirm.level });
  };
  const isActivation = confirm?.kind === 'activateChain' || confirm?.kind === 'activateLevel';
  const confirmMessage = !confirm
    ? ''
    : {
        activateChain: t.activateChainMessage,
        deactivateChain: t.deactivateChainMessage,
        activateLevel: t.activateLevelMessage,
        deactivateLevel: t.deactivateLevelMessage,
      }[confirm.kind];

  // ApprovalChainsListItemAction: WEB-QUIRK — Activate has no permission check, and Edit /
  // Deactivate need a cost center, so department-scoped chains can't be edited or deactivated.
  const canActivate = !isActive;
  const canDeactivate =
    checkOrganizationPermission(PERMISSIONS.APPROVAL_CHAINS_DEACTIVATE) &&
    !!approvalChain.cost_center_id &&
    isActive;
  const canEdit =
    checkOrganizationPermission(PERMISSIONS.APPROVAL_CHAINS_EDIT) &&
    approvalChain.cost_center_id !== null &&
    isActive;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={t.tooltips.expand}
        onPress={() => setExpanded((value) => !value)}
      >
        <Card.Content style={styles.summary}>
          <IconButton
            icon={expanded ? 'minus' : 'plus'}
            mode="outlined"
            size={14}
            iconColor={expanded ? palette.primary : palette.textSecondary}
            onPress={() => setExpanded((value) => !value)}
          />
          <View style={styles.flex}>
            <Text style={styles.bold} accessibilityHint={t.tooltips.type}>
              {approvalChain.process_type}
            </Text>
            <View style={styles.chips}>
              {approvalChain.department?.name ? (
                <Chip compact accessibilityHint={t.tooltips.department}>
                  {approvalChain.department.name}
                </Chip>
              ) : null}
              {approvalChain.cost_center?.name &&
              !DEPARTMENT_SCOPABLE_PROCESS_TYPES.includes(approvalChain.process_type) ? (
                <Chip compact accessibilityHint={t.tooltips.costCenter}>
                  {approvalChain.cost_center.name}
                </Chip>
              ) : null}
            </View>
          </View>
          <Chip
            compact
            style={{ backgroundColor: isActive ? palette.success : palette.warning }}
            textStyle={styles.chipText}
            accessibilityHint={t.status}
          >
            {approvalChain.status}
          </Chip>
        </Card.Content>
      </Pressable>

      {expanded ? (
        <>
          <Divider />
          <Card.Content style={styles.details}>
            {levelsQuery.isLoading ? <ActivityIndicator /> : null}
            <View style={styles.actions}>
              {canActivate ? (
                <IconButton
                  icon="restore"
                  accessibilityLabel={t.tooltips.activateChain}
                  onPress={() => setConfirm({ kind: 'activateChain' })}
                />
              ) : null}
              {canDeactivate ? (
                <IconButton
                  icon="block-helper"
                  iconColor={palette.error}
                  accessibilityLabel={t.tooltips.deactivateApprovalChain}
                  onPress={() => setConfirm({ kind: 'deactivateChain' })}
                />
              ) : null}
              {canEdit ? (
                <IconButton
                  icon="pencil-outline"
                  accessibilityLabel={t.tooltips.editChain}
                  onPress={() => setEditingChain(true)}
                />
              ) : null}
            </View>

            {/* ApprovalChainLevels */}
            {levels.length > 0 ? <Text style={styles.bold}>{t.chainLevels}</Text> : null}
            <View style={styles.levelsBar}>
              <View style={styles.flex}>
                <ApprovalStatusSelector value={levelStatus} onChange={setLevelStatus} />
              </View>
              {isActive ? (
                <IconButton
                  icon="playlist-plus"
                  accessibilityLabel={t.tooltips.addLevel}
                  onPress={() => setLevelDialog({})}
                />
              ) : null}
            </View>
            {levels.map((level) => {
              const levelActive = level.status === 'active';
              return (
                <View key={level.id} style={[styles.level, { borderColor: palette.divider }]}>
                  <View style={styles.flex}>
                    <Text accessibilityHint={t.tooltips.roleName}>{level.role?.name}</Text>
                    <Text
                      variant="bodySmall"
                      style={{ color: palette.textSecondary }}
                      accessibilityHint={t.tooltips.label}
                    >
                      {level.label}
                    </Text>
                  </View>
                  <Chip
                    compact
                    style={{ backgroundColor: levelActive ? palette.success : palette.warning }}
                    textStyle={styles.chipText}
                    accessibilityHint={t.status}
                  >
                    {level.status}
                  </Chip>
                  {/* WEB-QUIRK: level actions have no permission checks. */}
                  {isActive && levelActive ? (
                    <IconButton
                      icon="close-circle-outline"
                      iconColor={palette.error}
                      size={20}
                      accessibilityLabel={t.tooltips.deactivateLevel}
                      onPress={() => setConfirm({ kind: 'deactivateLevel', level })}
                    />
                  ) : null}
                  {isActive && !levelActive ? (
                    <IconButton
                      icon="restore"
                      size={20}
                      accessibilityLabel={t.tooltips.activateLevel}
                      onPress={() => setConfirm({ kind: 'activateLevel', level })}
                    />
                  ) : null}
                  {isActive && levelActive ? (
                    <IconButton
                      icon="pencil-outline"
                      size={20}
                      accessibilityLabel={t.tooltips.editLevel}
                      onPress={() => setLevelDialog({ level })}
                    />
                  ) : null}
                </View>
              );
            })}
          </Card.Content>
        </>
      ) : null}

      {editingChain ? (
        <EditChainDialog
          approvalChain={approvalChain}
          onDismiss={() => setEditingChain(false)}
          onNotice={onNotice}
        />
      ) : null}
      {levelDialog ? (
        <ApprovalChainLevelDialog
          approvalChainLevel={levelDialog.level}
          approvalChainId={levelDialog.level ? undefined : approvalChain.id}
          levels={levels}
          onDismiss={() => setLevelDialog(null)}
          onNotice={onNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={!!confirm}
        title={isActivation ? t.confirmActivation : t.confirmDeactivation}
        message={confirmMessage}
        confirmLabel={t.yes}
        confirming={chainMutation.isPending || levelMutation.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  flex: { flex: 1, gap: 4 },
  bold: { fontFamily: fonts.semiBold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chipText: { color: '#fff' },
  details: { gap: 8, paddingTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  levelsBar: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderTopWidth: 2,
    paddingTop: 6,
  },
});
