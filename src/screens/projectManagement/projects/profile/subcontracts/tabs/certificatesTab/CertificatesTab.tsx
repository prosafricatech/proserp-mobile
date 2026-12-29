// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificatesTab.tsx: a subcontract's certificates (GET /project-subcontracts/{id}/certificates,
// 10 per page), searched, with Add Certificate beside the search.
// Mobile: the tab sits inside the expanded subcontract row (itself a list row), so it pages with
// "Load more" instead of a nested scrolling list.
import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Searchbar, Text } from 'react-native-paper';
import { certificatesApi } from '../../../../../../../api/modules/projectManagement/certificates/services';
import type { Subcontract } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import { ErrorState } from '../../../../../../../components/common/ScreenState';
import { useDebouncedValue } from '../../../../../../../components/form/pickers/PickerField';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import Notice, { type NoticeState } from '../../../../../../procurement/stores/shared/Notice';
import { projectKeys } from '../../../../../projectQueries';
import CertificatesActionTail from './CertificatesActionTail';
import CertificatesListItem from './CertificatesListItem';

const common = dictionary.masters.common;

const PAGE_SIZE = 10;
const NO_NOTICE: NoticeState = { message: '' };

export type CertificatesTabProps = {
  subcontract: Subcontract;
};

export default function CertificatesTab({ subcontract }: CertificatesTabProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [search, setSearch] = useState('');
  const keyword = useDebouncedValue(search.trim());
  // Raised by the forms and the row actions; kept here so it outlives a closed dialog.
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);
  const showNotice = (message: string, isError?: boolean) => setNotice({ message, isError });

  // ---------- certificates (web 'Certificates') ----------
  const certificatesQuery = useInfiniteQuery({
    queryKey: [
      ...projectKeys.certificates.list(authOrganization?.organization.id, subcontract.id),
      { keyword },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      certificatesApi.list(subcontract.id, { keyword, page: pageParam, limit: PAGE_SIZE }),
    getNextPageParam: (last, pages) => {
      if (last.last_page != null) {
        const current = last.current_page ?? pages.length;
        return current < last.last_page ? current + 1 : undefined;
      }
      return (last.data?.length ?? 0) === PAGE_SIZE ? pages.length + 1 : undefined;
    },
  });
  const certificates = useMemo(
    () => certificatesQuery.data?.pages.flatMap((page) => page.data ?? []) ?? [],
    [certificatesQuery.data]
  );

  const listContent = certificatesQuery.isLoading ? (
    <ActivityIndicator style={styles.loading} />
  ) : certificatesQuery.isError && !certificatesQuery.data ? (
    <ErrorState error={certificatesQuery.error} onRetry={() => void certificatesQuery.refetch()} />
  ) : certificates.length === 0 ? (
    <Text style={[styles.empty, { color: palette.textSecondary }]}>
      {keyword ? common.noResults : common.empty}
    </Text>
  ) : (
    certificates.map((certificate) => (
      <CertificatesListItem key={certificate.id} certificate={certificate} onNotice={showNotice} />
    ))
  );

  return (
    <View style={styles.tab}>
      <View style={styles.toolbar}>
        <Searchbar
          placeholder={common.search}
          value={search}
          onChangeText={setSearch}
          style={[styles.search, { backgroundColor: palette.paper }]}
        />
        <CertificatesActionTail subcontract={subcontract} onNotice={showNotice} />
      </View>

      <View>{listContent}</View>

      {certificatesQuery.hasNextPage ? (
        <Button
          mode="outlined"
          loading={certificatesQuery.isFetchingNextPage}
          disabled={certificatesQuery.isFetchingNextPage}
          onPress={() => void certificatesQuery.fetchNextPage()}
          style={styles.loadMore}
        >
          {common.loadMore}
        </Button>
      ) : null}

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { gap: 8 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  search: { flex: 1 },
  loading: { paddingVertical: 16 },
  empty: { textAlign: 'center', paddingVertical: 12 },
  loadMore: { marginHorizontal: 8 },
});
