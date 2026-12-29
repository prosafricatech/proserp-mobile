import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { UserOutlet } from '../../../api/modules/pos/counter/types';
import { proformasApi } from '../../../api/modules/pos/proformas/services';
import type { Proforma } from '../../../api/modules/pos/proformas/types';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useSalesOutlet } from '../outlet/OutletProvider';
import ProformaListItem from './ProformaListItem';
import { proformaKeys } from './proformaQueries';

const t = dictionary.posExtra.proformas.list;

// Web FilterDate: the From / To pickers, sent only once applied.
type Filters = { from: string | null; to: string | null };
const emptyFilters: Filters = { from: null, to: null };

type Props = {
  onNotice: (message: string) => void;
};

// Port of live-repo pos/proformaInvoices/ProformaInvoicesList.tsx: the outlet's proformas,
// searchable and filtered by date, or a hint until an outlet is chosen.
export default function ProformaInvoicesList({ onNotice }: Props) {
  const { palette } = useAppTheme();
  const { activeOutlet } = useSalesOutlet();

  if (!activeOutlet) {
    return (
      <View style={styles.hintWrap}>
        <View style={[styles.hint, { borderColor: palette.info }]}>
          <Icon source="information-outline" size={20} color={palette.info} />
          <Text style={[styles.hintText, { color: palette.textPrimary }]}>{t.selectOutlet}</Text>
        </View>
      </View>
    );
  }

  // Like web, switching outlets keeps the search and date filters.
  return <RqList activeOutlet={activeOutlet} onNotice={onNotice} />;
}

function RqList({ activeOutlet, onNotice }: { activeOutlet: UserOutlet } & Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  // Web queryParams: keyword, sales_outlet_id (may be "all"), from, to; JumboRqList adds paging.
  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    proformasApi.list({ ...params, sales_outlet_id: activeOutlet.id });

  return (
    <ProsRqList<Proforma, Filters>
      title=""
      queryKey={proformaKeys.listFor(organization?.id, activeOutlet.id)}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      filterContent={(value, onChange) => (
        <>
          <DateTimeInput
            label={t.from}
            value={value.from}
            minDate={organization?.recording_start_date}
            onChange={(from) => onChange({ ...value, from })}
          />
          <DateTimeInput
            label={t.to}
            value={value.to}
            minDate={value.from}
            onChange={(to) => onChange({ ...value, to })}
          />
        </>
      )}
      renderItem={(proforma) => <ProformaListItem proforma={proforma} onNotice={onNotice} />}
      keyExtractor={(proforma) => String(proforma.id)}
      pageSize={10}
    />
  );
}

const styles = StyleSheet.create({
  hintWrap: { paddingHorizontal: 16, paddingTop: 12 },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  hintText: { flex: 1 },
});
