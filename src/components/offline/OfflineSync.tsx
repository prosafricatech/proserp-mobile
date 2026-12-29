import { onlineManager, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary, format } from '../../i18n';
import { formDraftStorage } from '../../lib/offline/formDraft';
import { outbox, useOutboxSummary } from '../../lib/offline/outbox';

// Connects the outbox to the app (Hatua 12; mobile only): it tells the outbox who is signed in,
// gives it the query client, and sends saved records when the connection returns or the app
// comes to the foreground. It also shows a short message once saved records were sent, and
// drops expired form drafts at start.
// Rendered once, inside AuthProvider and the Portal host (App.tsx).
export default function OfflineSync() {
  const queryClient = useQueryClient();
  const { status, authUser, authOrganization } = useAuth();
  const { lastSent } = useOutboxSummary();
  const insets = useSafeAreaInsets();
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  const userId = authUser?.user?.id;
  const organizationId = authOrganization?.organization?.id;

  useEffect(() => {
    outbox.setQueryClient(queryClient);
  }, [queryClient]);

  useEffect(() => {
    void outbox.load().catch(() => undefined);
    void formDraftStorage.prune().catch(() => undefined);
    const stopOnline = onlineManager.subscribe((online) => {
      if (online) void outbox.syncNow();
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') void outbox.syncNow();
    });
    return () => {
      stopOnline();
      appState.remove();
    };
  }, []);

  useEffect(() => {
    outbox.setScope(
      status === 'signedIn' && userId && organizationId
        ? { userId: String(userId), organizationId: String(organizationId) }
        : null
    );
  }, [status, userId, organizationId]);

  const visible = !!lastSent && lastSent.at !== dismissedAt;

  return (
    <Portal>
      <Snackbar
        visible={visible}
        onDismiss={() => setDismissedAt(lastSent?.at ?? null)}
        duration={4000}
        wrapperStyle={{ paddingBottom: insets.bottom }}
      >
        {lastSent ? format(dictionary.offline.sent, { count: lastSent.count }) : ''}
      </Snackbar>
    </Portal>
  );
}
