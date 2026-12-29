import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Divider,
  IconButton,
  Portal,
  Snackbar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import {
  moduleSettingsApi,
  type ModuleSetting,
  type SettingsModule,
  type UpdatedSetting,
} from '../../api/modules/moduleSettings/services';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

const t = dictionary.posExtra.masters.moduleSettings;
const common = dictionary.masters.common;

// Web shows the backend's message on errors.
const backendMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

// The text web's uncontrolled inputs start with (their defaultValue).
function initialText(setting: ModuleSetting) {
  switch (setting.data_type) {
    case 'integer':
    case 'double': {
      // A number input cannot show NaN, so web shows it empty.
      const value = Number(setting.value);
      return Number.isNaN(value) ? '' : String(value);
    }
    case 'string':
      // WEB-QUIRK: String(value) shows an empty setting as "null".
      return String(setting.value);
    default:
      return setting.value === null || setting.value === undefined ? '' : String(setting.value);
  }
}

function SettingRow({
  setting,
  onChange,
}: {
  setting: ModuleSetting;
  onChange: (value: unknown) => void;
}) {
  const { palette } = useAppTheme();
  const [checked, setChecked] = useState(Boolean(setting.value));
  const [text, setText] = useState(() => initialText(setting));
  const [showInfo, setShowInfo] = useState(false);

  const input = (multiline: boolean, numeric: boolean, toValue: (text: string) => unknown) => (
    <TextInput
      mode="outlined"
      dense
      multiline={multiline}
      numberOfLines={multiline ? 2 : undefined}
      keyboardType={numeric ? 'numeric' : 'default'}
      accessibilityLabel={setting.name}
      value={text}
      outlineStyle={styles.outline}
      outlineColor={palette.divider}
      activeOutlineColor={palette.primary}
      textColor={palette.textPrimary}
      style={{ backgroundColor: palette.paper }}
      onChangeText={(next) => {
        setText(next);
        onChange(toValue(next));
      }}
    />
  );

  return (
    <View style={styles.row}>
      <View style={styles.nameRow}>
        <Text style={[styles.name, { color: palette.textPrimary }]}>{setting.name}</Text>
        <IconButton
          icon="information-outline"
          size={20}
          accessibilityLabel={format(t.infoAbout, { name: setting.name })}
          onPress={() => setShowInfo((shown) => !shown)}
        />
      </View>
      {showInfo && setting.description ? (
        <Text style={[styles.description, { color: palette.textSecondary }]}>
          {setting.description}
        </Text>
      ) : null}

      {setting.data_type === 'boolean' ? (
        <Switch
          value={checked}
          accessibilityLabel={setting.name}
          onValueChange={(value) => {
            setChecked(value);
            onChange(value);
          }}
        />
      ) : setting.data_type === 'text' ? (
        input(true, false, (next) => next)
      ) : setting.data_type === 'integer' ? (
        // WEB-QUIRK: an empty or invalid number is NaN, which JSON sends as null.
        input(false, true, (next) => parseInt(next))
      ) : setting.data_type === 'string' ? (
        input(false, false, (next) => next)
      ) : setting.data_type === 'double' ? (
        input(false, true, (next) => parseFloat(next))
      ) : null}
    </View>
  );
}

// Port of live-repo sharedComponents/ModuleSettings.tsx: a subscribed module's settings, each
// edited by its data type, saved together through POST /module-settings.
export default function ModuleSettings({ module }: { module: SettingsModule[] }) {
  const { palette } = useAppTheme();
  const { refreshAuth } = useAuth();
  const [updatedSettings, setUpdatedSettings] = useState<UpdatedSetting[]>([]);
  const [formKey, setFormKey] = useState(0);
  const [notice, setNotice] = useState('');

  const { mutate: updateSettings, isPending } = useMutation({
    mutationFn: moduleSettingsApi.update,
    onSuccess: async (data) => {
      setNotice(data?.message || common.saved);
      // Web reloads the page so the new settings apply everywhere; mobile reloads the signed-in
      // user and organization, then shows the saved values.
      await refreshAuth().catch(() => undefined);
      setUpdatedSettings([]);
      setFormKey((key) => key + 1);
    },
    onError: (error) => setNotice(backendMessage(error) || t.failed),
  });

  const save = () => {
    if (updatedSettings.length === 0) {
      setNotice(t.noChanges);
      return;
    }
    updateSettings({ settings: updatedSettings });
  };

  // Web handleSettingsChange: one entry per changed setting, holding its latest value.
  const changeSetting = (id: number, value: unknown) =>
    setUpdatedSettings((current) => {
      const index = current.findIndex((item) => item.module_setting_id === id);
      if (index > -1) {
        const next = [...current];
        next[index] = { module_setting_id: id, value };
        return next;
      }
      return [...current, { module_setting_id: id, value }];
    });

  if (!module || module.length === 0) {
    return <Text style={{ color: palette.textPrimary }}>{t.empty}</Text>;
  }

  const settings = module[0].settings;

  return (
    <View>
      <View key={formKey}>
        {settings?.map((setting) => (
          <View key={setting.id}>
            <SettingRow setting={setting} onChange={(value) => changeSetting(setting.id, value)} />
            <Divider />
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <Button
          mode="contained"
          loading={isPending}
          disabled={isPending || updatedSettings.length === 0}
          onPress={save}
        >
          {t.save}
        </Button>
      </View>
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 8, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, fontFamily: fonts.medium, fontSize: 15 },
  description: { fontSize: 13, marginBottom: 4 },
  outline: { borderRadius: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 12 },
});
