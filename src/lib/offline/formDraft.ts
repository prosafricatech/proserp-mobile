import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { AppState } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';

// Device drafts of a form (Hatua 12, user decision 2026-12-23: the fuel shift form keeps a draft
// on the device next to web's server autosave). Web has no such thing; it is mobile only.
//
// A draft is the form's values, written to AsyncStorage a second after the user changes
// something, when the app goes to the background and when the form closes. It belongs to one
// user and organization, and to the record the consumer names in `key`. When the form opens
// again and a draft is found, the consumer asks the user to continue from it or discard it
// (DraftRestoreDialog); until then nothing is written, so the fresh form never overwrites it.
// After a successful save the consumer calls clear().
//
// Values must be JSON data (dates as strings, as the mobile date inputs keep them).

const PREFIX = 'proserp.formDraft.';

/** Drafts older than this are dropped, at app start and when a form looks for one. */
export const FORM_DRAFT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export type FormDraft<T> = { values: T; savedAt: number };

const storageKey = (userId: string, organizationId: string, key: string) =>
  `${PREFIX}${userId}.${organizationId}.${key}`;

const isExpired = (draft: { savedAt?: unknown } | null, maxAge: number) =>
  !draft || typeof draft.savedAt !== 'number' || Date.now() - draft.savedAt > maxAge;

export const formDraftStorage = {
  async load<T>(fullKey: string, maxAge = FORM_DRAFT_MAX_AGE): Promise<FormDraft<T> | null> {
    try {
      const raw = await AsyncStorage.getItem(fullKey);
      if (!raw) return null;
      const draft = JSON.parse(raw) as FormDraft<T>;
      if (isExpired(draft, maxAge)) {
        await AsyncStorage.removeItem(fullKey);
        return null;
      }
      return draft;
    } catch {
      // An unreadable draft is treated as none.
      return null;
    }
  },

  async save<T>(fullKey: string, values: T): Promise<number> {
    const draft: FormDraft<T> = { values, savedAt: Date.now() };
    await AsyncStorage.setItem(fullKey, JSON.stringify(draft));
    return draft.savedAt;
  },

  async remove(fullKey: string) {
    await AsyncStorage.removeItem(fullKey);
  },

  /** Drops every expired draft on this device, whoever saved it (called at app start). */
  async prune(maxAge = FORM_DRAFT_MAX_AGE) {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    if (!keys.length) return;
    const entries = await AsyncStorage.multiGet(keys);
    const expired = entries
      .filter(([, raw]) => {
        try {
          return isExpired(raw ? JSON.parse(raw) : null, maxAge);
        } catch {
          return true;
        }
      })
      .map(([key]) => key);
    if (expired.length) await AsyncStorage.multiRemove(expired);
  },
};

type Options<T extends FieldValues> = {
  /**
   * The form and record, e.g. `salesShift:${stationId}:${shiftId ?? 'new'}`; null turns drafts
   * off (for example until the record is known). When the key changes while there are unsaved
   * changes (a new record got its id from its first save), the draft moves to the new key.
   */
  key: string | null;
  form: UseFormReturn<T>;
  /** How long after the last change the draft is written (default 1 s). */
  debounceMs?: number;
  maxAgeMs?: number;
};

export type FormDraftHandle<T> = {
  /** A draft found for this key, waiting for restore() or discard(). */
  draft: FormDraft<T> | null;
  /** False while the device is still being checked for a draft. */
  ready: boolean;
  /** Puts the draft's values in the form (they count as unsaved changes) and keeps saving. */
  restore: () => void;
  /** Deletes the draft found on opening; the form keeps its current values. */
  discard: () => Promise<void>;
  /** Deletes the draft after a successful save; nothing is written until the next change. */
  clear: () => Promise<void>;
  /** Writes the values soon, for changes the user made without typing (rows added or removed). */
  save: () => void;
  /** When the values were last written to the device. */
  savedAt: number | null;
};

export function useFormDraft<T extends FieldValues>({
  key,
  form,
  debounceMs = 1000,
  maxAgeMs = FORM_DRAFT_MAX_AGE,
}: Options<T>): FormDraftHandle<T> {
  const { authUser, authOrganization } = useAuth();
  const userId = authUser?.user?.id;
  const organizationId = authOrganization?.organization?.id;
  const fullKey =
    key && userId != null && organizationId != null
      ? storageKey(String(userId), String(organizationId), key)
      : null;

  // What the device holds for the current key: null until it was read; `draft` stays set until
  // the user restores or discards it.
  const [found, setFound] = useState<{ key: string; draft: FormDraft<T> | null } | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True once the user changed something (or restored a draft): only then is anything written,
  // so a form that was merely opened leaves the device alone.
  const live = useRef(false);
  const previousKey = useRef<string | null>(null);
  // Writes and deletes run one after another, so a delete is never undone by an earlier write.
  const chain = useRef<Promise<void>>(Promise.resolve());

  const enqueue = useCallback((task: () => Promise<void>) => {
    const next = chain.current.then(task).catch(() => undefined);
    chain.current = next;
    return next;
  }, []);

  const write = useCallback(() => {
    timer.current = null;
    if (!fullKey) return Promise.resolve();
    const values = form.getValues();
    return enqueue(async () => {
      setSavedAt(await formDraftStorage.save(fullKey, values));
    });
  }, [enqueue, form, fullKey]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void write(), debounceMs);
  }, [debounceMs, write]);

  // Read the device when the key changes; move unsaved changes to a new key.
  useEffect(() => {
    const from = previousKey.current;
    previousKey.current = fullKey;
    if (!fullKey) return;

    if (from && from !== fullKey && live.current) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const values = form.getValues();
      void enqueue(async () => {
        await formDraftStorage.remove(from);
        setSavedAt(await formDraftStorage.save(fullKey, values));
        setFound({ key: fullKey, draft: null });
      });
      return;
    }

    let cancelled = false;
    live.current = false;
    void formDraftStorage.load<T>(fullKey, maxAgeMs).then((draft) => {
      if (!cancelled) setFound({ key: fullKey, draft });
    });
    return () => {
      cancelled = true;
    };
  }, [enqueue, form, fullKey, maxAgeMs]);

  const ready = !!fullKey && found?.key === fullKey;
  const draft = ready ? (found?.draft ?? null) : null;

  // Follow the user's changes while no found draft waits for a decision.
  useEffect(() => {
    if (!ready || draft) return;
    const subscription = form.watch((_values, { type }) => {
      if (type === 'change') live.current = true;
      if (live.current) schedule();
    });
    return () => subscription.unsubscribe();
  }, [draft, form, ready, schedule]);

  // Write at once when the app leaves the foreground or the form closes.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && timer.current) {
        clearTimeout(timer.current);
        void write();
      }
    });
    return () => {
      subscription.remove();
      if (timer.current) {
        clearTimeout(timer.current);
        void write();
      }
    };
  }, [write]);

  const restore = useCallback(() => {
    if (!fullKey || !draft) return;
    form.reset(draft.values, { keepDefaultValues: true });
    live.current = true;
    setSavedAt(draft.savedAt);
    setFound({ key: fullKey, draft: null });
  }, [draft, form, fullKey]);

  const discard = useCallback(async () => {
    if (!fullKey) return;
    setFound({ key: fullKey, draft: null });
    await enqueue(() => formDraftStorage.remove(fullKey));
  }, [enqueue, fullKey]);

  const clear = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    live.current = false;
    setSavedAt(null);
    if (fullKey) await enqueue(() => formDraftStorage.remove(fullKey));
  }, [enqueue, fullKey]);

  const save = useCallback(() => {
    live.current = true;
    schedule();
  }, [schedule]);

  return { draft, ready, restore, discard, clear, save, savedAt };
}
