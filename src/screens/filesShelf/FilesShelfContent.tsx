// Port of live-repo filesShelf/FilesShelf.tsx below its page gate (FilesShelf.tsx): the
// organization's files, searchable and paged (10 a page, like web's JumboRqList). Web's toolbar
// filters: "Related To" and "File Type" apply at once, as on web; the From / To pickers, which
// web applies with its "Filter Dates" button, become the list's filter sheet (its Apply button).
// Browse only (user decision 2026-12-24, as web): uploads stay in each feature's attachment
// dialog.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import type { Attachment } from '../../api/modules/filesShelf/attachments/services';
import { filesShelfApi } from '../../api/modules/filesShelf/shelf/services';
import { useAuth } from '../../auth/AuthProvider';
import DateTimeInput from '../../components/form/DateTimeInput';
import ProsRqList from '../../components/list/ProsRqList';
import { dictionary } from '../../i18n';
import AttachmentablesSelector from './AttachmentablesSelector';
import FileTypesSelector from './FileTypesSelector';
import FilesShelfListItem from './FilesShelfListItem';
import { filesShelfKeys } from './filesShelfQueries';

const t = dictionary.admin.filesShelf;

type Filters = {
  attachmentables: string[];
  extensions: string[];
  from: string | null;
  to: string | null;
};

const NO_FILTERS: Filters = { attachmentables: [], extensions: [], from: null, to: null };

export default function FilesShelfContent() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // The shelf shows its rows' messages (a file that cannot be opened).
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<Attachment, Filters>
        title=""
        queryKey={filesShelfKeys.list(authOrganization?.organization.id)}
        fetchPage={filesShelfApi.list}
        filters={filters}
        // The sheet holds only the dates, so its "Clear filters" clears only the dates.
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        pageSize={10}
        toolbar={
          <View style={styles.toolbar}>
            <AttachmentablesSelector
              value={filters.attachmentables}
              onChange={(attachmentables) =>
                setFilters((current) => ({ ...current, attachmentables }))
              }
            />
            <FileTypesSelector
              value={filters.extensions}
              onChange={(extensions) => setFilters((current) => ({ ...current, extensions }))}
            />
          </View>
        }
        filterContent={(value, onChange) => (
          <>
            <DateTimeInput
              label={t.list.labels.from}
              value={value.from}
              minDate={authOrganization?.organization.recording_start_date}
              clearLabel={t.clearDate}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={t.list.labels.to}
              value={value.to}
              minDate={value.from}
              clearLabel={t.clearDate}
              onChange={(to) => onChange({ ...value, to })}
            />
          </>
        )}
        renderItem={(attachment) => (
          <FilesShelfListItem attachment={attachment} onNotice={setNotice} />
        )}
        keyExtractor={(attachment) => String(attachment.id)}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 8 },
});
