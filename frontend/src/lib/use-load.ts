'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './client-api';

/** Loads a signed-in resource, again when the path changes, and lets the page edit its copy once the API has the change. */
export function useLoad<R>(path: string) {
  const [state, setState] = useState<{ data?: R; error?: string }>({});
  const latest = useRef({ path, run: 0, loading: false });

  /** Only the newest request may answer, so a slow one cannot bring back an older search or undo an edit. */
  const retry = useCallback(async () => {
    const now = latest.current;
    const run = ++now.run;
    now.loading = true;
    const next = await api<R>(now.path).then((data) => ({ data }), (e: Error) => ({ error: e.message }));
    if (run !== now.run) return;
    now.loading = false;
    setState(next);
  }, []);

  useEffect(() => {
    const now = latest.current;
    now.path = path;
    void retry();
    return () => { now.run++; };
  }, [path, retry]);

  const setData = useCallback((change: (old: R) => R) => {
    setState((s) => (s.data === undefined ? s : { data: change(s.data) }));
    // What is on its way was read before this change, so ask again.
    if (latest.current.loading) void retry();
  }, [retry]);

  return { ...state, setData, retry };
}
