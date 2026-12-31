import { canConfirmPresence, canEndTest, getFullName, getOngoingAlert, getStatusLabel } from '../candidate.js';

// Birthdates have no time: without UTC, they could be displayed as the day before
const birthdateFormat = new Intl.DateTimeFormat('fr', { dateStyle: 'short', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' });

export function CandidateRow({ candidate, session, onAlertClick, onPresenceClick, onOptionsClick }) {
  const name = getFullName(candidate);
  const alert = getOngoingAlert(candidate);
  const alertLabel = alert === 'companion' ? 'Extension non détectée' : 'Gérer le signalement';
  const presenceLabel = candidate.authorizedToStart ? 'Annuler la confirmation' : 'Confirmer la présence';

  return (
    <li className={alert ? 'has-alert' : undefined} data-candidate-id={candidate.id}>
      <span className="candidate-identity">
        <span className="candidate-name">{name}</span>
        <span className="candidate-birthdate">
          Date de naissance : {birthdateFormat.format(new Date(candidate.birthdate))}
        </span>
      </span>
      <span className="candidate-status">{getStatusLabel(candidate)}</span>
      <span className="candidate-times">{formatTimes(candidate)}</span>
      <div className="candidate-actions">
        {alert && (
          <button className="candidate-alert" aria-label={`${alertLabel} : ${name}`} onClick={onAlertClick}>
            {alertLabel}
          </button>
        )}
        {canConfirmPresence(candidate, session) && (
          <button
            className={candidate.authorizedToStart ? 'candidate-presence secondary' : 'candidate-presence'}
            aria-label={`${presenceLabel} : ${name}`}
            onClick={onPresenceClick}
          >
            {presenceLabel}
          </button>
        )}
        {canEndTest(candidate) && (
          <button className="candidate-options secondary" aria-label={`Options : ${name}`} onClick={onOptionsClick}>
            Options
          </button>
        )}
      </div>
    </li>
  );
}

function formatTimes({ startDateTime, theoricalEndDateTime }) {
  if (!startDateTime || !theoricalEndDateTime) return '';
  return `${timeFormat.format(new Date(startDateTime))} – ${timeFormat.format(new Date(theoricalEndDateTime))}`;
}
