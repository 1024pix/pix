import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import * as api from './api.js';
import { findNewAlerts } from './candidate.js';
import { coalesce } from './coalesce.js';
import { watchSession } from './watch-session.js';

/**
 * Loads the session, and keeps it up to date until the component is unmounted.
 *
 * @param {string} sessionId
 * @param {{ onNewAlerts: (candidates: object[]) => void, onDenied: () => void }} handlers
 * @returns {{ session: object | null, isConnected: boolean, refresh: () => Promise<void> }}
 */
export function useSupervisedSession(sessionId, handlers) {
  const [session, setSession] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const refreshRef = useRef(null);
  const onNewAlerts = useEffectEvent(handlers.onNewAlerts);
  const onDenied = useEffectEvent(handlers.onDenied);

  useEffect(() => {
    const watcher = new AbortController();
    let previousSession = null;

    const refresh = coalesce(async () => {
      try {
        const updatedSession = await api.getSession(sessionId);
        // The invigilator may have left in the meantime
        if (watcher.signal.aborted) return;
        const newAlerts = previousSession ? findNewAlerts(previousSession.candidates, updatedSession.candidates) : [];
        previousSession = updatedSession;
        setSession(updatedSession);
        if (newAlerts.length > 0) onNewAlerts(newAlerts);
      } catch (error) {
        if (error instanceof api.ApiError && [401, 403].includes(error.status) && !watcher.signal.aborted) onDenied();
        // Otherwise, the next signal or poll will try again
      }
    });

    refreshRef.current = refresh;
    refresh();
    watchSession({
      openStream: (signal) => api.openSessionEvents(sessionId, signal),
      onChange: refresh,
      onConnectionChange: setIsConnected,
      onDenied: () => onDenied(),
      signal: watcher.signal,
    });

    return () => watcher.abort();
  }, [sessionId]);

  const refresh = useCallback(() => refreshRef.current(), []);

  return { session, isConnected, refresh };
}
