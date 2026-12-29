import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, ProgressBar, Text } from 'react-native-paper';
import { requisitionsApi } from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
};

// Port of live-repo RequisitionsWaitingForSelector.tsx: filter by the role the next
// approval is waiting for. Roles come from GET /approving-roles?mainOnly=true.
export default function RequisitionsWaitingForSelector({ value, onChange }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const t = dictionary.processApproval;

  const rolesQuery = useQuery({
    queryKey: ['processApproval', authOrganization?.organization.id, 'approvingRoles'],
    queryFn: () => requisitionsApi.approvingRoles(),
  });

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{t.waitingFor}</Text>
      {rolesQuery.isPending ? (
        <ProgressBar indeterminate color={palette.primary} />
      ) : (
        <View style={styles.options}>
          <Chip
            selected={value === null}
            showSelectedCheck={false}
            mode={value === null ? 'flat' : 'outlined'}
            onPress={() => onChange(null)}
          >
            {t.processTypes.all}
          </Chip>
          {(rolesQuery.data ?? []).map((role) => (
            <Chip
              key={role.id}
              selected={value === role.id}
              showSelectedCheck={false}
              mode={value === role.id ? 'flat' : 'outlined'}
              onPress={() => onChange(role.id)}
            >
              {role.name}
            </Chip>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
