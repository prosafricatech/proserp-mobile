import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Button, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  approvalChainsApi,
  type ApprovalChainLevel,
} from '../../../api/modules/masters/approvalChains/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import LevelFields, { validateLevel, type LevelDraft, type LevelErrors } from './LevelFields';

const t = dictionary.approvalChains.levelDialog;
const BEGINNING = 'beginning';

type Props = {
  // Edit an existing level, or add one to this chain.
  approvalChainLevel?: ApprovalChainLevel;
  approvalChainId?: number;
  // The levels shown in the list item, for the "Position" choices.
  levels: ApprovalChainLevel[];
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo masters/approvalChains/form/ApprovalChainLevelDialog.tsx.
export default function ApprovalChainLevelDialog({
  approvalChainLevel,
  approvalChainId,
  levels,
  onDismiss,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const isEditMode = !!approvalChainLevel?.id;

  const [level, setLevel] = useState<LevelDraft>({
    role_id: approvalChainLevel?.role_id ?? approvalChainLevel?.role?.id ?? null,
    role: approvalChainLevel?.role ?? null,
    label: approvalChainLevel?.label ?? '',
    remarks: approvalChainLevel?.remarks ?? '',
    can_finalize: approvalChainLevel?.can_finalize ?? 0,
    can_override: approvalChainLevel?.can_override ?? 0,
  });
  const [errors, setErrors] = useState<LevelErrors>({});
  // Unchanged, an edited level keeps its own position.
  const [positionIndex, setPositionIndex] = useState<number | null>(
    approvalChainLevel?.position_index ?? null
  );
  const [positionChoice, setPositionChoice] = useState('');

  // "At the beginning", or after any other level (the level's own slot is left out).
  const positionOptions = [
    { value: BEGINNING, label: t.atTheBeginning, position_index: null as number | null },
    ...levels.map((item) => ({
      value: String(item.id),
      label: t.after.replace('{role}', item.role?.name ?? '').replace('{label}', item.label ?? ''),
      position_index: item.position_index ?? null,
    })),
  ].filter((option) => option.position_index !== approvalChainLevel?.position_index);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      isEditMode
        ? approvalChainsApi.updateLevel({ ...payload, id: approvalChainLevel!.id! })
        : approvalChainsApi.addLevel(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: ['approvalChains', organizationId, 'levels'],
      });
      if (data?.message) onNotice(data.message);
      onDismiss();
    },
    onError: (error) => {
      const message = isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      onNotice(message || (isEditMode ? t.updateFailed : t.addFailed));
    },
  });

  const submit = () => {
    const next = validateLevel(level);
    if (!isEditMode && !approvalChainId) {
      onNotice(t.chainRequired);
      return;
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    mutation.mutate({
      id: approvalChainLevel?.id,
      approval_chain_id: approvalChainId,
      position_index: positionIndex,
      ...level,
    });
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
            <Appbar.Content title={isEditMode ? t.titleEdit : t.titleAdd} />
            <Appbar.Action icon="close" accessibilityLabel={t.cancel} onPress={onDismiss} />
          </Appbar.Header>
          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <LevelFields
              value={level}
              errors={errors}
              onChange={(patch) => {
                setLevel((current) => ({ ...current, ...patch }));
                setErrors({});
              }}
            >
              <SelectInput
                label={t.position}
                options={positionOptions}
                value={positionChoice}
                onChange={(option) => {
                  const picked = positionOptions.find((item) => item.value === option.value);
                  setPositionChoice(option.value);
                  setPositionIndex(
                    picked && picked.position_index !== null ? picked.position_index + 1 : null
                  );
                }}
              />
            </LevelFields>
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
