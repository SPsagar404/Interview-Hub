'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, refreshSession, setAccessToken } from '@/lib/client-api';
import type { Me, Question, Session } from '@/lib/types';

/** Says a session may exist, so anonymous visitors never call the API. It is not a credential. */
const HINT = 'ih-signed-in';
const hint = {
  get: () => { try { return localStorage.getItem(HINT) === '1'; } catch { return false; } },
  set: (on: boolean) => { try { if (on) localStorage.setItem(HINT, '1'); else localStorage.removeItem(HINT); } catch { /* storage is off */ } },
};

interface Auth {
  status: 'loading' | 'out' | 'in';
  user: Me | null;
  savedIds: ReadonlySet<string>;
  accept: (session: Session) => void;
  restore: () => Promise<boolean>;
  setUser: (user: Me) => void;
  signOut: () => Promise<void>;
  toggleSaved: (id: string) => Promise<void>;
}

const Context = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(Context);
  if (!auth) throw new Error('useAuth needs AuthProvider');
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Pick<Auth, 'status' | 'user'>>({ status: 'loading', user: null });
  const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(new Set());
  /** Saves changed since this session's list was asked for. They are newer than the list. */
  const changes = useRef(new Map<string, boolean>());

  const accept = useCallback((session: Session) => {
    setAccessToken(session.accessToken);
    hint.set(true);
    setState({ status: 'in', user: session.user });
    const mine = new Map<string, boolean>();
    changes.current = mine;
    api<Question[]>('/saved').then((list) => {
      if (changes.current !== mine) return; // signed out, or someone else signed in
      const ids = new Set(list.map((q) => q.id));
      for (const [id, saved] of mine) if (saved) ids.add(id); else ids.delete(id);
      setSavedIds(ids);
    }, () => undefined);
  }, []);

  const clear = useCallback(() => {
    setAccessToken(null);
    hint.set(false);
    changes.current = new Map();
    setSavedIds(new Set());
    setState({ status: 'out', user: null });
  }, []);

  const restore = useCallback(async () => {
    try {
      accept(await refreshSession());
      return true;
    } catch (error) {
      // Being offline is not being signed out: keep the hint and try again on the next visit.
      if (error instanceof ApiError && error.status === 401) clear();
      else setState({ status: 'out', user: null });
      return false;
    }
  }, [accept, clear]);

  useEffect(() => {
    void Promise.resolve().then(async () => { if (hint.get()) await restore(); else setState({ status: 'out', user: null }); });
    // Signing out in one tab signs out the others.
    const onStorage = (e: StorageEvent) => { if (e.key === HINT && e.newValue === null) clear(); };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
  }, [restore, clear]);

  const value = useMemo<Auth>(() => ({
    ...state, savedIds, accept, restore,
    setUser: (user) => setState({ status: 'in', user }),
    signOut: async () => {
      await api('/auth/logout', 'POST', {});
      clear();
    },
    toggleSaved: async (id) => {
      const has = savedIds.has(id);
      const flip = (add: boolean) => {
        changes.current.set(id, add);
        setSavedIds((old) => {
          const next = new Set(old);
          if (add) next.add(id); else next.delete(id);
          return next;
        });
      };
      flip(!has);
      try {
        await (has ? api(`/saved/${encodeURIComponent(id)}`, 'DELETE') : api('/saved', 'POST', { questionId: id }));
      } catch (error) {
        flip(has);
        throw error;
      }
    },
  }), [state, savedIds, accept, restore, clear]);

  return <Context value={value}>{children}</Context>;
}
