import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { rfqsApi } from '../../../api/modules/procurement/rfqs/services';
import type { RFQListRow } from '../../../api/modules/procurement/rfqs/types';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import RFQListItem from './listItem/RFQListItem';
import RFQActionTail from './RFQActionTail';
import { useRfqKeys } from './rfqShared';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;

type Filters = { status: string };
const emptyFilters: Filters = { status: '' };

// WEB-QUIRK: the list filter sends capitalised statuses ("Draft", "Sent", …) while the RFQ
// form saves lowercase ones; the backend matches them, so the values are kept as web sends them.
const STATUS_OPTIONS = [
  { value: '', label: extra.list.all },
  { value: 'Draft', label: t.form.statusOptions.draft },
  { value: 'Sent', label: t.form.statusOptions.sent },
  { value: 'Closed', label: t.form.statusOptions.closed },
  { value: 'Canceled', label: t.form.statusOptions.canceled },
];

// Port of live-repo procurement/rfqs/RFQs.tsx (route /procurement/rfqs).
export function RFQs() {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const keys = useRfqKeys();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  if (!organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={extra.access}
        modules={MODULES.PROCUREMENT_AND_SUPPLY}
        iconSize={96}
      />
    );
  }
  if (
    !checkOrganizationPermission([
      PERMISSIONS.RFQS_READ,
      PERMISSIONS.RFQS_CREATE,
      PERMISSIONS.RFQS_EDIT,
      PERMISSIONS.RFQS_DELETE,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={extra.access} iconSize={96} />;
  }

  // Web JumboRqList queryParams: { keyword, status, page, limit }.
  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    rfqsApi.list({
      page: params.page,
      limit: params.limit,
      keyword: params.keyword,
      status: params.status,
    });

  return (
    <ProsRqList<RFQListRow, Filters>
      title={extra.list.title}
      queryKey={keys.list}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<RFQActionTail />}
      toolbar={
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{t.common.status}</Text>
          <View style={styles.chips}>
            {STATUS_OPTIONS.map((option) => {
              const selected = filters.status === option.value;
              return (
                <Chip
                  key={option.value || 'all'}
                  selected={selected}
                  showSelectedCheck={false}
                  mode={selected ? 'flat' : 'outlined'}
                  onPress={() => setFilters({ status: option.value })}
                >
                  {option.label}
                </Chip>
              );
            })}
          </View>
        </View>
      }
      renderItem={(rfq) => <RFQListItem rfq={rfq} />}
      keyExtractor={(rfq) => String(rfq.id)}
      pageSize={10}
    />
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
