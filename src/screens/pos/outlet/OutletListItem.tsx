import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, Chip, Icon, Text } from 'react-native-paper';
import type { Outlet } from '../../../api/modules/pos/outlets/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { outletTypeLabel } from './OutletFormDialog';
import OutletListItemAction from './OutletListItemAction';

const t = dictionary.pos.forms.outlet.labels;
const x = dictionary.posExtra.masters.outlets;

// Web StyledCountBadge: an icon with a count (MUI hides a zero count).
function CountBadge({ icon, count, label }: { icon: string; count: number; label: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.badgeBox} accessible accessibilityLabel={label}>
      <Icon source={icon} size={22} color={palette.textSecondary} />
      <Badge
        visible={count > 0}
        size={18}
        style={[styles.badge, { backgroundColor: palette.primary, borderColor: palette.paper }]}
      >
        {count}
      </Badge>
    </View>
  );
}

// Port of live-repo pos/outlet/OutletListItem.tsx: name and type, address, store chips, and the
// counters / users counts.
export default function OutletListItem({
  outlet,
  onNotice,
}: {
  outlet: Outlet;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text
              style={[styles.name, { color: palette.textPrimary }]}
              accessibilityLabel={`${t.name}: ${outlet.name}`}
            >
              {outlet.name}
            </Text>
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${t.type}: ${outletTypeLabel(outlet.type)}`}
            >
              {outletTypeLabel(outlet.type)}
            </Text>
          </View>
          <OutletListItemAction outlet={outlet} onNotice={onNotice} />
        </View>

        {outlet.address ? (
          <Text
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${t.address}: ${outlet.address}`}
          >
            {outlet.address}
          </Text>
        ) : null}

        {outlet.stores?.length ? (
          <View style={styles.chips} accessibilityLabel={x.stores}>
            {outlet.stores.map((store) => (
              <Chip key={store.id} compact mode="outlined">
                {store.name}
              </Chip>
            ))}
          </View>
        ) : null}

        <View style={styles.counts}>
          {/* WEB-QUIRK kept: the badge shows 1 when the outlet has no counters list at all. */}
          <CountBadge
            icon="point-of-sale"
            count={outlet.counters?.length ?? 1}
            label={format(x.countersCount, { count: outlet.counters?.length ?? 0 })}
          />
          <CountBadge
            icon="account-multiple-outline"
            count={outlet.users?.length ?? 1}
            label={format(x.usersCount, { count: outlet.users?.length ?? 0 })}
          />
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  counts: { flexDirection: 'row', justifyContent: 'flex-end', gap: 22, paddingRight: 6 },
  badgeBox: { paddingTop: 6, paddingRight: 8 },
  badge: { position: 'absolute', top: 0, right: -4, borderWidth: 2 },
});
