import React from 'react';
import { Chip } from 'react-native-paper';
import { dictionary } from '../../../i18n';

type Props = {
  value: boolean;
  onChange: (value: boolean) => void;
};

// Port of live-repo MyRequisitionsToggle.tsx: a chip that limits the list to my requisitions.
export default function MyRequisitionsToggle({ value, onChange }: Props) {
  const t = dictionary.processApproval;

  return (
    <Chip
      icon="account-outline"
      mode={value ? 'flat' : 'outlined'}
      selected={value}
      showSelectedCheck={false}
      onPress={() => onChange(!value)}
      accessibilityHint={value ? t.myRequisitionsOn : t.myRequisitionsOff}
    >
      {t.myRequisitions}
    </Chip>
  );
}
