import { useRef, useState } from 'react';

import * as api from '../api.js';
import { getFullName, getOngoingAlert, matchesSearch } from '../candidate.js';
import { useSupervisedSession } from '../use-supervised-session.js';
import { CandidateDialog } from './CandidateDialog.jsx';
import { CandidateRow } from './CandidateRow.jsx';

export function Supervising({ sessionId, onLeave }) {
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [announcement, setAnnouncement] = useState({ id: 0, message: '' });
  const [dialog, setDialog] = useState(null);
  const pendingPresences = useRef(new Set());
  const titleRef = useRef(null);
  const listRef = useRef(null);

  const { session, isConnected, refresh } = useSupervisedSession(sessionId, {
    onNewAlerts: (candidates) =>
      setAnnouncement(({ id }) => ({
        id: id + 1,
        message: `Nouveau signalement : ${candidates.map(getFullName).join(', ')}`,
      })),
    onDenied: () => onLeave('Votre accès à cette session a expiré.'),
  });

  const candidates = session?.candidates ?? [];
  const startedCount = candidates.filter(({ assessmentStatus }) => assessmentStatus === 'started').length;

  async function togglePresence(candidate) {
    // Not a disabled button, which would lose the focus
    if (pendingPresences.current.has(candidate.id)) return;
    pendingPresences.current.add(candidate.id);
    setError('');
    try {
      await api.setAuthorizedToStart({
        candidateId: candidate.id,
        authorizedToStart: !candidate.authorizedToStart,
      });
      await refresh();
    } catch {
      setError(`La présence de ${getFullName(candidate)} n'a pas pu être modifiée. Merci de réessayer.`);
    } finally {
      pendingPresences.current.delete(candidate.id);
    }
  }

  function closeDialog() {
    setDialog(null);
    // The browser gives the focus back to the button that opened the dialog, unless it is gone
    const { activeElement } = document;
    if (activeElement !== document.body && activeElement.checkVisibility()) return;
    const button = listRef.current.querySelector(`[data-candidate-id="${dialog.candidate.id}"] button`);
    (button ?? titleRef.current).focus();
  }

  return (
    <main>
      <header className="session">
        <div>
          <h1>{session && `Session ${session.id}`}</h1>
          <p>{session && [session.address, `salle ${session.room}`, session.examiner].join(' · ')}</p>
        </div>
        <p className={isConnected ? 'connection is-connected' : 'connection'} role="status">
          {isConnected ? 'En direct' : 'Connexion en cours…'}
        </p>
        <button className="secondary" onClick={() => onLeave()}>
          Quitter
        </button>
      </header>
      <section aria-labelledby="candidates-title">
        <h2 id="candidates-title" tabIndex={-1} ref={titleRef}>
          Candidats
        </h2>
        <label>
          Rechercher un candidat{' '}
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <p>{session && `${candidates.length} candidat(s), dont ${startedCount} en cours de test`}</p>
        <p>
          Confirmez la présence de chaque candidat pour l'autoriser à commencer son test. La confirmation est valable 15
          minutes. Passé ce délai, elle doit être renouvelée si le candidat n'a pas commencé.
        </p>
        <p className="error" role="alert">
          {error}
        </p>
        <ul className="candidates" ref={listRef}>
          {candidates
            .filter((candidate) => matchesSearch(candidate, search))
            .map((candidate) => (
              <CandidateRow
                key={candidate.id}
                candidate={candidate}
                session={session}
                onAlertClick={() => setDialog({ candidate, viewName: getOngoingAlert(candidate) })}
                onPresenceClick={() => togglePresence(candidate)}
                onOptionsClick={() => setDialog({ candidate, viewName: 'options' })}
              />
            ))}
        </ul>
      </section>
      <p className="visually-hidden" role="alert">
        {/* With a new key, the same message is announced again */}
        <span key={announcement.id}>{announcement.message}</span>
      </p>
      {dialog && (
        <CandidateDialog
          session={session}
          openedCandidate={dialog.candidate}
          initialViewName={dialog.viewName}
          onDone={refresh}
          onClose={closeDialog}
        />
      )}
    </main>
  );
}
