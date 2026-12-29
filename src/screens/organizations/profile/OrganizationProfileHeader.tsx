// Port of live-repo organizations/profile/header/{Header,HeaderActions}.tsx: the organization's
// logo, name and address, its email, TIN and phone, then Dashboard / Load and Edit.
// OrganizationProfile.tsx already applies Header.tsx's redirect and loads the organization.

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Button, Portal, Snackbar, Text } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import type { Organization } from '../../../auth/types';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import type { RootStackParamList } from '../../../navigation/RootNavigator';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.organizationProfile.header;

export type OrganizationProfileHeaderProps = {
  // The profile's organization (web useOrganizationProfile().organization), loaded.
  organization: Organization;
};

// Ids arrive as numbers or strings; compare them as strings.
const sameId = (a?: string | number | null, b?: string | number | null) =>
  a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

export default function OrganizationProfileHeader({
  organization,
}: OrganizationProfileHeaderProps) {
  const { palette } = useAppTheme();

  // Web's three contacts, each shown only when the organization has it.
  const contacts = [
    { key: 'email', value: organization.email, label: t.labels.email },
    { key: 'tin', value: organization.tin, label: t.labels.tin },
    { key: 'phone', value: organization.phone, label: t.labels.phone },
  ].filter((contact) => !!contact.value);

  return (
    <View style={styles.header}>
      {/* ---------- logo, name, address ---------- */}
      <View style={styles.identity}>
        {organization.logo_path ? (
          <Image
            source={{ uri: organization.logo_path }}
            style={styles.logo}
            contentFit="cover"
            accessibilityLabel={organization.name}
          />
        ) : (
          // Web's default.png is missing, so MUI shows the name's first letter.
          <Avatar.Text
            size={72}
            label={(organization.name?.[0] ?? '?').toUpperCase()}
            style={{ backgroundColor: palette.textSecondary }}
          />
        )}
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={[styles.name, { color: palette.textPrimary }]}>
            {organization.name}
          </Text>
          {organization.address ? (
            <Text style={[styles.address, { color: palette.textPrimary }]}>
              {organization.address}
            </Text>
          ) : null}
        </View>
      </View>

      {/* ---------- email, TIN, phone ---------- */}
      {contacts.length > 0 ? (
        <View style={styles.contacts}>
          {contacts.map((contact) => (
            <View
              key={contact.key}
              style={[styles.contact, contact.key === 'email' ? styles.wide : null]}
            >
              <Text
                style={[styles.contactValue, { color: palette.textPrimary }]}
                selectable
                numberOfLines={2}
              >
                {contact.value}
              </Text>
              <Text style={[styles.contactLabel, { color: palette.textSecondary }]}>
                {contact.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <HeaderActions organization={organization} />
    </View>
  );
}

// Port of HeaderActions.tsx.
function HeaderActions({ organization }: { organization: Organization }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { authOrganization, checkOrganizationPermission, loadOrganization } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const isAuthOrganization = sameId(authOrganization?.organization?.id, organization.id);

  // Web: load the organization, or open the dashboard when it is already the loaded one. (The
  // shell only shows the profile of the loaded organization, so Dashboard is what shows.)
  const onLoad = async () => {
    if (isAuthOrganization) {
      navigation.popTo('App', { screen: 'Dashboard' });
      return;
    }
    if (isLoading) return;
    setIsLoading(true);
    try {
      await loadOrganization(String(organization.id));
      setNotice(format(t.messages.organizationLoaded, { organizationName: organization.name }));
    } catch {
      // Web's error callback shows "Something went wrong".
      setNotice(t.messages.generalError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.actions}>
      <Button
        mode="text"
        icon={isAuthOrganization ? 'view-dashboard-outline' : 'chevron-right'}
        loading={isLoading}
        disabled={isLoading}
        onPress={onLoad}
        // Web tooltip.
        accessibilityHint={format(t.tooltips.loadOrganization, {
          organizationName: organization.name,
        })}
      >
        {isAuthOrganization ? t.buttons.dashboard : t.buttons.load}
      </Button>

      {isAuthOrganization && checkOrganizationPermission(PERMISSIONS.ORGANIZATION_UPDATE) ? (
        <Button
          mode="text"
          icon="pencil"
          uppercase={false}
          accessibilityHint={t.tooltips.editOrganization}
          onPress={() =>
            navigation.navigate('OrganizationForm', { organizationId: String(organization.id) })
          }
        >
          {t.buttons.edit}
        </Button>
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 72, height: 72, borderRadius: 36 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 20 },
  address: { fontSize: 12, marginTop: 4 },
  contacts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  contact: { flexGrow: 1, flexBasis: '50%', alignItems: 'center' },
  wide: { flexBasis: '100%' },
  contactValue: { fontFamily: fonts.semiBold, fontSize: 15, textAlign: 'center' },
  contactLabel: { fontSize: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
