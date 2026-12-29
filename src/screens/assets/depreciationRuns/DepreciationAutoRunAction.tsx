// Port of live-repo assets/depreciationRuns/DepreciationAutoRunAction.tsx: the "Auto-run: On / Off"
// button (ASSETS_DEPRECIATE only), green while automatic depreciation is on, and the settings
// dialog it opens (mounted only while open, like web). It reads "Off" until the settings load,
// as web does.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DepreciationAutoRunForm from './DepreciationAutoRunForm';
import { useDepreciationTemplate } from './useDepreciationTemplate';

const t = dictionary.assets.depreciationRuns.autoRun;

type Props = {
  // The list shows the saved message after the dialog closes.
  onNotice: (message: string) => void;
};

export default function DepreciationAutoRunAction({ onNotice }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [open, setOpen] = useState(false);

  const allowed = checkOrganizationPermission([PERMISSIONS.ASSETS_DEPRECIATE]);
  const templateQuery = useDepreciationTemplate(allowed);

  if (!allowed) return null;

  // Web color "success" when on, "inherit" otherwise.
  const on = !!templateQuery.data?.enabled;
  const color = on ? palette.success : palette.textPrimary;

  return (
    <>
      <Button
        mode="outlined"
        icon="autorenew"
        textColor={color}
        style={[styles.button, { borderColor: on ? palette.success : palette.divider }]}
        contentStyle={styles.content}
        onPress={() => setOpen(true)}
      >
        {`${t.button}: ${on ? t.statusOn : t.statusOff}`}
      </Button>
      {open ? <DepreciationAutoRunForm onClose={() => setOpen(false)} onSaved={onNotice} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { flexShrink: 1 },
  content: { minHeight: 44 },
});
