import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, ProgressBar } from 'react-native-paper';
import { costCentersApi } from '../../api/modules/masters/costCenters/services';
import type { OrganizationUser } from '../../api/modules/masters/types';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary } from '../../i18n';
import MultiSelect from './MultiSelect';
import { useAppTheme } from '../../theme/ThemeProvider';
import { SelectInput } from './SelectField';

type UserRef = { id: OrganizationUser['id'] };

type CommonProps = {
  // Web default label "Users".
  label?: string;
  error?: string;
  // Users left out of the options (web excludeUsers).
  excludeUsers?: UserRef[];
};

type SingleProps = CommonProps & {
  multiple?: false;
  value: OrganizationUser | null;
  onChange: (user: OrganizationUser | null) => void;
};

type MultipleProps = CommonProps & {
  multiple: true;
  value: OrganizationUser[];
  onChange: (users: OrganizationUser[]) => void;
};

// The organization's users (web ['users', organizationId]); other mobile forms share this key.
export const organizationUsersKey = (organizationId: number | string | undefined) => [
  'organizations',
  organizationId,
  'users',
];

// Port of live-repo components/sharedComponents/UsersSelector.tsx: pick one organization user
// (or several with `multiple`), labelled by name, with duplicates and excluded users left out.
// Mobile keeps the value controlled by the caller (web's defaultValue is the caller's initial
// state).
export default function UsersSelector(props: SingleProps | MultipleProps) {
  const { label = dictionary.tooltips.users, error, excludeUsers } = props;
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  const usersQuery = useQuery({
    queryKey: organizationUsersKey(organizationId),
    queryFn: () => costCentersApi.organizationUsers(organizationId as number | string),
    enabled: !!organizationId,
  });

  // Web: the first copy of each user, without the excluded ones.
  const users = useMemo(() => {
    const excluded = new Set((excludeUsers ?? []).map((user) => String(user.id)));
    const unique = new Map<string, OrganizationUser>();
    (usersQuery.data ?? []).forEach((user) => {
      const id = String(user.id);
      if (!excluded.has(id) && !unique.has(id)) unique.set(id, user);
    });
    return Array.from(unique.values());
  }, [usersQuery.data, excludeUsers]);

  const progress = usersQuery.isFetching ? (
    <ProgressBar indeterminate color={palette.primary} />
  ) : null;

  if (props.multiple) {
    const { value, onChange } = props;
    // Picked users stay shown and kept even if the list does not have them (web keeps them as
    // Autocomplete chips, e.g. a notify user who has left the organization), like the single mode.
    const known = [
      ...users,
      ...value.filter((picked) => !users.some((user) => String(user.id) === String(picked.id))),
    ];
    return (
      <View>
        <MultiSelect
          label={label}
          options={known.map((user) => ({ value: String(user.id), label: user.name }))}
          value={value.map((user) => String(user.id))}
          loading={usersQuery.isFetching}
          onChange={(ids) =>
            onChange(
              ids
                .map((id) => known.find((user) => String(user.id) === id))
                .filter((user): user is OrganizationUser => !!user)
            )
          }
        />
        {error ? <HelperText type="error">{error}</HelperText> : null}
      </View>
    );
  }

  const { value, onChange } = props;
  // A picked user stays shown even if the list has not loaded it (web Autocomplete value).
  const options = users.map((user) => ({ value: String(user.id), label: user.name }));
  if (value && !options.some((option) => option.value === String(value.id))) {
    options.push({ value: String(value.id), label: value.name });
  }

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <SelectInput
            label={label}
            options={options}
            value={value ? String(value.id) : ''}
            error={error}
            onChange={(option) =>
              onChange(users.find((user) => String(user.id) === option.value) ?? null)
            }
          />
        </View>
        {value ? (
          <IconButton
            icon="close"
            style={styles.sideButton}
            accessibilityLabel={dictionary.accountsExtra.ledgers.clear}
            onPress={() => onChange(null)}
          />
        ) : null}
      </View>
      {progress}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the clear button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
