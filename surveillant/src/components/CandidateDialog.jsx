import { useEffect, useRef, useState } from 'react';

import * as api from '../api.js';
import { getFullName } from '../candidate.js';
import { VIEWS } from '../dialog-views.js';

const DEFAULT_ERROR = 'Une erreur a eu lieu. Merci de réessayer.';

/** Mounted when the dialog opens, unmounted when it closes: its state never outlives an opening */
export function CandidateDialog({ session, openedCandidate, initialViewName, onDone, onClose }) {
  const [viewName, setViewName] = useState(initialViewName);
  const [error, setError] = useState('');
  // Once an action is done, the dialog only shows its outcome, whatever happens in the session
  const [success, setSuccess] = useState(null);
  // While an action is running, the dialog ignores the updates of the session
  const [runningCandidate, setRunningCandidate] = useState(null);
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const titleRef = useRef(null);

  const view = VIEWS[viewName];
  const candidate = runningCandidate ?? session.candidates.find(({ id }) => id === openedCandidate.id);
  const isAvailable = Boolean(candidate) && view.isAvailable(candidate);
  const canAct = isAvailable && !success;
  const reasons = (canAct && view.getReasons?.(candidate)) || [];
  const actions = canAct ? view.getActions(candidate) : [];
  const message = success ?? (isAvailable ? view.message : "Cette action n'est plus possible : la situation a changé.");

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  // Whenever the content changes, start reading it from the title
  const contentKey = JSON.stringify([viewName, message, reasons, actions]);
  useEffect(() => titleRef.current.focus(), [contentKey]);

  async function trigger(action) {
    if (action.goTo) {
      setError('');
      setViewName(action.goTo);
      return;
    }
    if (runningCandidate) return;
    if (action.needsReason && !formRef.current.reportValidity()) return;

    setRunningCandidate(candidate);
    setError('');
    try {
      const reason = new FormData(formRef.current).get('reason');
      const params = { sessionId: session.id, candidateId: candidate.id, userId: candidate.userId };
      await action.run(api, params, reason);
      setSuccess(action.success);
    } catch (error) {
      setError(action.errors?.[error.code] ?? DEFAULT_ERROR);
    } finally {
      setRunningCandidate(null);
      onDone();
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="candidate-dialog-title" onClose={onClose}>
      <form ref={formRef} onSubmit={(event) => event.preventDefault()}>
        <h2 id="candidate-dialog-title" tabIndex={-1} ref={titleRef}>
          {view.title(getFullName(candidate ?? openedCandidate))}
        </h2>
        <p>{message}</p>
        {reasons.length > 0 && (
          <fieldset data-dialog="reasons">
            <legend>Motif du signalement</legend>
            <div data-dialog="reasons-list">
              {reasons.map(({ value, label }) => (
                <label key={value}>
                  <input type="radio" name="reason" value={value} required />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p className="error" role="alert">
          {error}
        </p>
        <div className="actions">
          {actions.map((action) => (
            <button key={action.label} type="button" className={action.className} onClick={() => trigger(action)}>
              {action.label}
            </button>
          ))}
          <button type="button" className="secondary" onClick={() => dialogRef.current.close()}>
            {canAct ? 'Annuler' : 'Fermer'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
