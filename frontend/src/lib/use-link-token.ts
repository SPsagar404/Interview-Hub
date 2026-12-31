'use client';

import { useSyncExternalStore } from 'react';

const none = () => () => undefined;

/** The secret in an emailed link. It sits after the #, so it never reaches a server log or another site. */
export const useLinkToken = () =>
  useSyncExternalStore(none, () => new URLSearchParams(location.hash.slice(1)).get('token') ?? '', () => null);
