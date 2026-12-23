const COMPLETED_STATUSES = ['completed', 'endedByInvigilator'];
const collator = new Intl.Collator('fr', { sensitivity: 'base', ignorePunctuation: true });

export function getFullName({ firstName, lastName }) {
  return `${lastName} ${firstName}`;
}

/** @returns {'challenge' | 'companion' | null} */
export function getOngoingAlert({ challengeLiveAlert, companionLiveAlert }) {
  if (companionLiveAlert?.status === 'ONGOING') return 'companion';
  if (challengeLiveAlert?.status === 'ongoing') return 'challenge';
  return null;
}

export function getStatusLabel(candidate) {
  if (COMPLETED_STATUSES.includes(candidate.assessmentStatus)) return 'Terminé';
  if (candidate.assessmentStatus === 'started') {
    return candidate.hasExceededCertificationDuration ? 'Temps écoulé' : 'En cours';
  }
  return candidate.authorizedToStart ? 'Autorisé à commencer' : 'Présence à confirmer';
}

export function canConfirmPresence({ assessmentStatus }, { hasExpired }) {
  return !assessmentStatus && !hasExpired;
}

export function matchesSearch({ firstName, lastName }, search) {
  const query = search.trim();
  return [`${firstName} ${lastName}`, `${lastName} ${firstName}`].some(
    (name) => collator.compare(name.slice(0, query.length), query) === 0,
  );
}

/** Candidates whose alert was not already there in the previous list */
export function findNewAlerts(previousCandidates, candidates) {
  const alreadyAlerting = new Set(previousCandidates.filter(getOngoingAlert).map(({ id }) => id));
  return candidates.filter((candidate) => getOngoingAlert(candidate) && !alreadyAlerting.has(candidate.id));
}
