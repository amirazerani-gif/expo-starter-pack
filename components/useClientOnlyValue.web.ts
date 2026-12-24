import { useSyncExternalStore } from 'react';

// The server snapshot is used while rendering on the server and while
// hydrating, so the client value only appears once hydration is done.
const subscribe = () => () => {};

export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  return useSyncExternalStore<S | C>(
    subscribe,
    () => client,
    () => server,
  );
}
