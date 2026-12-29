import React, { createContext, useContext, useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';

const ScreenNoticeContext = createContext<(message: string) => void>(() => undefined);

// Screen-level snackbar (web enqueueSnackbar is app-wide). Row actions report through it, so a
// "deleted" message stays on screen after the list refresh removes the row that sent it.
export function ScreenNoticeProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState('');

  return (
    <ScreenNoticeContext.Provider value={setMessage}>
      {children}
      <Portal>
        <Snackbar visible={!!message} onDismiss={() => setMessage('')} duration={2800}>
          {message}
        </Snackbar>
      </Portal>
    </ScreenNoticeContext.Provider>
  );
}

export const useScreenNotice = () => useContext(ScreenNoticeContext);
