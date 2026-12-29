// Port of live-repo payrollPeriods/PayrollPeriodItemAction.tsx: preview / edit / delete icons
// for a payroll period. Note: on web this component is not rendered anywhere (the period list
// item does not use it); it is ported for parity and is likewise not wired here.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Modal, Portal, ProgressBar, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { payrollPeriodsApi } from '../../../api/modules/humanResources/payrollPeriods/services';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import PayrollPeriodForm from './PayrollPeriodForm';
import PayrollPeriodNewViewDialog from './PayrollPeriodNewViewDialog';
import { buildPeriodViewData, type PeriodViewData } from './payrollPeriodView';
import { periodQueryKey } from './periodUtils';

const t = dictionary.hr.payrollPeriods;
const tips = dictionary.tooltips;

type Props = {
  payrollPeriod: PayrollPeriod;
  hasRuns?: boolean;
};

export default function PayrollPeriodItemAction({ payrollPeriod, hasRuns = false }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();

  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [periodData, setPeriodData] = useState<PeriodViewData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- Delete ----
  const { mutate: deletePeriod, isPending: isDeleting } = useMutation({
    mutationFn: () => payrollPeriodsApi.remove(payrollPeriod.id),
    onSuccess: () => {
      setNotice(t.itemAction.messages.deleted);
      void queryClient.invalidateQueries({
        queryKey: periodQueryKey(authOrganization?.organization.id),
      });
    },
    onError: (error: any) =>
      setNotice(error?.response?.data?.message || t.itemAction.messages.deleteFailed),
  });

  // ---- Preview: load the period with its runs, then open the salary payroll view ----
  // Web triggers this through a useEffect on isLoading; mobile fetches from the press handler.
  const openPreview = async () => {
    if (!payrollPeriod?.id) return;
    setIsLoading(true);
    try {
      const response = await payrollPeriodsApi.show(payrollPeriod.id);
      setPeriodData(buildPeriodViewData(response));
    } catch (error) {
      console.error(error);
      setNotice(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = () => {
    if (hasRuns) {
      setNotice(t.itemAction.messages.cannotDeleteWithRuns);
      return;
    }
    setConfirmDelete(true);
  };

  const canEdit = !hasRuns || payrollPeriod.status?.toLowerCase() === 'draft';

  return (
    <>
      {openEditDialog ? (
        <PayrollPeriodForm
          payrollPeriod={payrollPeriod}
          onClose={() => setOpenEditDialog(false)}
          onNotice={setNotice}
        />
      ) : null}

      {/* Web: a dialog with only a LinearProgress while the period loads. */}
      <Portal>
        <Modal
          visible={isLoading}
          dismissable={false}
          contentContainerStyle={[styles.progress, { backgroundColor: palette.paper }]}
        >
          <ProgressBar indeterminate />
        </Modal>
      </Portal>

      {periodData ? (
        <PayrollPeriodNewViewDialog
          open
          onClose={() => setPeriodData(null)}
          period={periodData.period}
          runs={periodData.runs}
          hasTypes={periodData.hasTypes}
          employeeTypes={periodData.employeeTypes}
          uniqueTypes={periodData.uniqueTypes}
          isLoading={isLoading}
        />
      ) : null}

      <View style={styles.row}>
        <IconButton
          icon="eye-outline"
          size={20}
          accessibilityLabel={tips.previewPeriodRun}
          onPress={() => void openPreview()}
        />
        {canEdit ? (
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.edit}
            onPress={() => setOpenEditDialog(true)}
          />
        ) : null}
        {!hasRuns ? (
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.delete}
            disabled={isDeleting}
            onPress={handleDelete}
          />
        ) : null}
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        title={t.itemAction.deleteDialog.title}
        message={t.itemAction.deleteDialog.content
          .replace('{year}', String(payrollPeriod.year))
          .replace('{month}', String(payrollPeriod.month))}
        confirmLabel={t.common.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deletePeriod();
        }}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  progress: { margin: 24, padding: 16, borderRadius: 8 },
});
