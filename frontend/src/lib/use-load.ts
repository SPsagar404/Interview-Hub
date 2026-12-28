'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './client-api';

/** Loads a signed-in resource once, and lets the page edit its copy. */
export function useLoad<R>(path: string) {
  const [state, setState] = useState<{ data?: R; error?: string }>({});
  const load = useCallback(() => api<R>(path).then((data) => setState({ data }), (e: Error) => setState({ error: e.message })), [path]);
  useEffect(() => { void load(); }, [load]);
  const setData = useCallback((change: (old: R) => R) => setState((s) => (s.data === undefined ? s : { data: change(s.data) })), []);
  return { ...state, setData, retry: load };
}
