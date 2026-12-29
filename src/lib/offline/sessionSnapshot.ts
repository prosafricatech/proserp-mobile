import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { AuthOrganization, AuthUser } from '../../auth/types';

// A copy of the signed-in user and organization (permissions, subscriptions, settings), so the
// app can open without a network (Hatua 12, user decision 2026-12-23). The token itself stays
// in SecureStore. The copy is only used with the token and organization it was saved with:
// it keeps a SHA-256 hash of the token, never the token.
//
// While the app runs on this copy, permissions may be out of date; the server checks them again
// when records are sent, and a refused record waits in the outbox as "rejected".

const KEY = 'proserp.sessionSnapshot';
// An older copy is not trusted: the user signs in online again.
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export type SessionSnapshot = {
  tokenHash: string;
  organizationId: string | null;
  authUser: AuthUser;
  authOrganization: AuthOrganization | null;
  savedAt: number;
};

const hashToken = (token: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, token);

export const sessionSnapshot = {
  async save(params: {
    token: string;
    organizationId: string | null;
    authUser: AuthUser;
    authOrganization: AuthOrganization | null;
  }) {
    const snapshot: SessionSnapshot = {
      tokenHash: await hashToken(params.token),
      organizationId: params.organizationId,
      authUser: params.authUser,
      authOrganization: params.authOrganization,
      savedAt: Date.now(),
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(snapshot));
  },

  /** The saved copy for this token and organization, or null. */
  async load(token: string, organizationId: string | null): Promise<SessionSnapshot | null> {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    let snapshot: SessionSnapshot;
    try {
      snapshot = JSON.parse(raw) as SessionSnapshot;
    } catch {
      return null;
    }
    if (Date.now() - snapshot.savedAt > MAX_AGE) return null;
    if (snapshot.organizationId !== organizationId) return null;
    if (snapshot.tokenHash !== (await hashToken(token))) return null;
    return snapshot.authUser?.user ? snapshot : null;
  },

  async clear() {
    await AsyncStorage.removeItem(KEY);
  },
};
