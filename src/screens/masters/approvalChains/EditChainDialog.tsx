import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Button, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  approvalChainsApi,
  type ApprovalChain,
} from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import { DEPARTMENT_SCOPABLE_PROCESS_TYPES } from '../../../constants/processTypes';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ChainFields, { type ChainDraft } from './ChainFields';

const t = dictionary.approvalChains.chainForm;

type Props = {
  approvalChain: ApprovalChain;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo masters/approvalChains/form/EditChainDialog.tsx.
export default function EditChainDialog({ approvalChain, onDismiss, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  // A chain that predates department scoping may still carry a cost center; resending it
  // would trip the backend's "cost center scoping is retired for this type" guard.
  const isDepartmentScoped = DEPARTMENT_SCOPABLE_PROCESS_TYPES.includes(approvalChain.process_type);
  const [chain, setChain] = useState<ChainDraft>({
    process_type: approvalChain.process_type,
    cost_center_id: isDepartmentScoped ? null : (approvalChain.cost_center_id ?? null),
    department_id: approvalChain.department_id ?? null,
    remarks: approvalChain.remarks ?? '',
  });
  const [processTypeError, setProcessTypeError] = useState('');

  const mutation = useMutation({
    mutationFn: () => approvalChainsApi.update({ id: approvalChain.id, ...chain }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['approvalChains', organizationId] });
      if (data?.message) onNotice(data.message);
      onDismiss();
    },
    onError: (error) => {
      const message = isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      if (message) onNotice(message);
    },
  });

  const submit = () => {
    if (!chain.process_type) {
      setProcessTypeError(t.processTypeRequired);
      return;
    }
    mutation.mutate();
  };

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.titleEdit} />
            <Appbar.Action icon="close" accessibilityLabel={t.cancel} onPress={onDismiss} />
          </Appbar.Header>
          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <ChainFields
              value={chain}
              processTypeError={processTypeError}
              currentCostCenter={approvalChain.cost_center}
              currentDepartment={approvalChain.department}
              onChange={(patch) => {
                if (patch.process_type) setProcessTypeError('');
                setChain((current) => ({ ...current, ...patch }));
              }}
            />
          </KeyboardAwareScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={mutation.isPending}>
              {t.cancel}
            </Button>
            <Button
              mode="contained"
              onPress={submit}
              loading={mutation.isPending}
              disabled={mutation.isPending}
            >
              {t.submit}
            </Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
