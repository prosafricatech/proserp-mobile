// Port of live-repo payrollPeriods/tabs/PayrollPeriodAdjustmentsAction.tsx.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  payrollPeriodId: number;
  year: number;
  month: number;
};

// WEB-QUIRK kept: web sets `openDialog` on press but never renders a dialog for it (and the
// component is not used anywhere), so pressing the button has no visible effect.
export default function PayrollPeriodAdjustmentsAction(_props: Props) {
  const { palette } = useAppTheme();
  const [, setOpenDialog] = useState(false);
  return (
    <IconButton
      icon="tune-variant"
      size={20}
      iconColor={palette.info}
      accessibilityLabel={dictionary.tooltips.adHocAdjustments}
      onPress={() => setOpenDialog(true)}
    />
  );
}
