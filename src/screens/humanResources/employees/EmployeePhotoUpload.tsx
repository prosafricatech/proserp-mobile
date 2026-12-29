import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Avatar, IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { employeesApi } from '../../../api/modules/humanResources/employees/services';
import type { PickedFile } from '../../../api/upload';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useEmployeesKey } from './employeesShared';

const t = dictionary.hr.employees;

type Props = {
  employeeId: number;
  photoPath?: string | null;
  firstName?: string | null;
  size?: number;
  editable?: boolean;
  onChanged?: () => void;
};

// Port of live-repo employees/EmployeePhotoUpload.tsx: the employee's photo (or their
// initial) that doubles as the upload / replace / remove control when `editable`.
export default function EmployeePhotoUpload({
  employeeId,
  photoPath,
  firstName,
  size = 64,
  editable = true,
  onChanged,
}: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const employeesKey = useEmployeesKey();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notice, setNotice] = useState('');

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: [...employeesKey, 'detail', employeeId] });
    onChanged?.();
  };

  // ---- Mutations ----
  const uploadMutation = useMutation({
    mutationFn: (file: PickedFile) => employeesApi.uploadPhoto(employeeId, file),
    onSuccess: () => {
      invalidate();
      setNotice(t.photo.updated);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => employeesApi.removePhoto(employeeId),
    onSuccess: () => {
      invalidate();
      setNotice(t.photo.removed);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const isBusy = uploadMutation.isPending || deleteMutation.isPending;

  // Mobile: the photo library replaces web's <input type="file" accept="image/png,jpeg,webp">.
  const pickPhoto = async () => {
    setMenuOpen(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    uploadMutation.mutate({
      uri: asset.uri,
      name: asset.fileName ?? 'photo.jpg',
      type: asset.mimeType ?? 'image/jpeg',
    });
  };

  const avatar = photoPath ? (
    <Avatar.Image size={size} source={{ uri: photoPath }} />
  ) : (
    <Avatar.Text
      size={size}
      label={firstName?.[0] ?? '?'}
      style={{ backgroundColor: palette.primary }}
      labelStyle={{ fontSize: size / (64 / 24) }}
    />
  );

  if (!editable) return avatar;

  return (
    <View style={{ width: size, height: size }}>
      {avatar}
      {isBusy ? (
        <View style={[styles.busy, { borderRadius: size / 2 }]}>
          <ActivityIndicator size={size / 3} color="#FFFFFF" />
        </View>
      ) : null}
      <View style={styles.cameraWrap}>
        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <IconButton
              icon="camera-outline"
              size={14}
              mode="outlined"
              disabled={isBusy}
              accessibilityLabel={dictionary.tooltips.changePhoto}
              onPress={() => setMenuOpen(true)}
              style={[styles.cameraButton, { backgroundColor: palette.paper }]}
            />
          }
        >
          <Menu.Item
            leadingIcon="camera-outline"
            title={photoPath ? t.photo.replace : t.photo.upload}
            onPress={() => void pickPhoto()}
          />
          {photoPath ? (
            <Menu.Item
              leadingIcon="delete-outline"
              title={t.photo.remove}
              onPress={() => {
                setMenuOpen(false);
                setConfirmRemove(true);
              }}
            />
          ) : null}
        </Menu>
      </View>
      <ConfirmDialog
        visible={confirmRemove}
        title={t.photo.removeTitle}
        message={t.photo.removeContent}
        confirmLabel={t.photo.remove}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          deleteMutation.mutate();
        }}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  busy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  cameraWrap: { position: 'absolute', bottom: -10, right: -10 },
  cameraButton: { margin: 0 },
});
