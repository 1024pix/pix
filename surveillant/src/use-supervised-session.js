import { onScopeDispose, ref, shallowRef } from 'vue';

import * as api from './api.js';
import { findNewAlerts } from './candidate.js';
import { coalesce } from './coalesce.js';
import { watchSession } from './watch-session.js';

/**
 * Loads the session, and keeps it up to date until the component is unmounted.
 *
 * @param {string} sessionId
 * @param {{ onNewAlerts: (candidates: object[]) => void, onDenied: () => void }} handlers
 */
export function useSupervisedSession(sessionId, { onNewAlerts, onDenied }) {
  // Always replaced as a whole, hence shallow
  const session = shallowRef(null);
  const isConnected = ref(false);
  const watcher = new AbortController();

  const refresh = coalesce(async () => {
    try {
      const updatedSession = await api.getSession(sessionId);
      // The invigilator may have left in the meantime
      if (watcher.signal.aborted) return;
      const newAlerts = session.value ? findNewAlerts(session.value.candidates, updatedSession.candidates) : [];
      session.value = updatedSession;
      if (newAlerts.length > 0) onNewAlerts(newAlerts);
    } catch (error) {
      if (error instanceof api.ApiError && [401, 403].includes(error.status) && !watcher.signal.aborted) onDenied();
      // Otherwise, the next signal or poll will try again
    }
  });

  refresh();
  watchSession({
    openStream: (signal) => api.openSessionEvents(sessionId, signal),
    onChange: refresh,
    onConnectionChange: (value) => (isConnected.value = value),
    onDenied,
    signal: watcher.signal,
  });
  onScopeDispose(() => watcher.abort());

  return { session, isConnected, refresh };
}
