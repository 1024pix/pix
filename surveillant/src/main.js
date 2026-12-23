import * as api from './api.js';
import { findNewAlerts, getFullName, getOngoingAlert, matchesSearch } from './candidate.js';
import { createCandidateList } from './candidate-list.js';
import { coalesce } from './coalesce.js';
import { watchSession } from './watch-session.js';

const LOGIN_ERRORS = {
  CERTIFICATION_CENTER_IS_ARCHIVED: 'Le centre de certification est désactivé.',
  SESSION_FINALIZED: "La session a été finalisée. L'accès à son espace surveillant n'est plus possible.",
  SESSION_NOT_JOINABLE: "La session n'est pas encore accessible.",
};

const byId = (id) => document.getElementById(id);
const loginForm = byId('login-form');
const dialog = byId('alert-dialog');

let session = null;
let watcher = null;
let dialogCandidateId = null;
const pendingPresences = new Set();

const candidateList = createCandidateList(byId('candidates'), {
  onAlertClick: openAlertDialog,
  onPresenceClick: togglePresence,
});

const refresh = coalesce(async () => {
  const currentWatcher = watcher;
  try {
    const updatedSession = await api.getSession(api.getSupervisedSessionId());
    // The invigilator may have left in the meantime
    if (watcher !== currentWatcher || currentWatcher === null) return;
    const newAlerts = session ? findNewAlerts(session.candidates, updatedSession.candidates) : [];
    session = updatedSession;
    render();
    if (newAlerts.length > 0) announce(`Nouveau signalement : ${newAlerts.map(getFullName).join(', ')}`);
  } catch (error) {
    if (error instanceof api.ApiError && [401, 403].includes(error.status)) {
      if (watcher === currentWatcher) leave('Votre accès à cette session a expiré.');
    }
    // Otherwise, the next signal or poll will try again
  }
});

function render() {
  const { candidates } = session;
  byId('session-title').textContent = `Session ${session.id}`;
  byId('session-details').textContent = [session.address, `salle ${session.room}`, session.examiner].join(' · ');
  const started = candidates.filter(({ assessmentStatus }) => assessmentStatus === 'started').length;
  byId('candidates-count').textContent = `${candidates.length} candidat(s), dont ${started} en cours de test`;
  candidateList.update(
    candidates.filter((candidate) => matchesSearch(candidate, byId('search').value)),
    session,
  );
  if (dialog.open) renderDialog();
}

async function togglePresence(candidateId) {
  // Not a disabled button, which would lose the focus
  if (pendingPresences.has(candidateId)) return;
  pendingPresences.add(candidateId);
  byId('candidates-error').textContent = '';
  const candidate = session.candidates.find(({ id }) => id === candidateId);
  try {
    await api.setAuthorizedToStart({ candidateId, authorizedToStart: !candidate.authorizedToStart });
    await refresh();
  } catch {
    byId('candidates-error').textContent =
      `La présence de ${getFullName(candidate)} n'a pas pu être modifiée. Merci de réessayer.`;
  } finally {
    pendingPresences.delete(candidateId);
  }
}

function openAlertDialog(candidateId) {
  dialogCandidateId = candidateId;
  byId('alert-error').textContent = '';
  renderDialog();
  dialog.showModal();
}

function renderDialog() {
  const candidate = session.candidates.find(({ id }) => id === dialogCandidateId);
  const alert = candidate && getOngoingAlert(candidate);
  if (candidate) byId('alert-title').textContent = `Signalement de ${getFullName(candidate)}`;
  byId('alert-message').textContent =
    {
      challenge: 'Refuser le signalement permet au candidat de reprendre la question en cours.',
      companion: "L'extension Pix Companion n'est pas détectée. À traiter dans Pix Certif pendant le prototype.",
    }[alert] ?? 'Aucun signalement en cours pour ce candidat.';
  byId('alert-dismiss').hidden = alert !== 'challenge';
}

async function dismissAlert() {
  const button = byId('alert-dismiss');
  const candidate = session.candidates.find(({ id }) => id === dialogCandidateId);
  button.disabled = true;
  try {
    await api.dismissLiveAlert({ sessionId: session.id, userId: candidate.userId });
    dialog.close();
  } catch {
    byId('alert-error').textContent = 'Une erreur a eu lieu. Merci de réessayer.';
  } finally {
    button.disabled = false;
  }
  await refresh();
}

function announce(message) {
  byId('announcements').textContent = message;
}

function supervise() {
  watcher = new AbortController();
  byId('login').hidden = true;
  byId('supervising').hidden = false;
  setConnected(false);
  refresh();
  watchSession({
    openStream: (signal) => api.openSessionEvents(api.getSupervisedSessionId(), signal),
    onChange: refresh,
    onConnectionChange: setConnected,
    onDenied: () => leave('Votre accès à cette session a expiré.'),
    signal: watcher.signal,
  });
}

function setConnected(isConnected) {
  byId('connection').textContent = isConnected ? 'En direct' : 'Connexion en cours…';
  byId('connection').classList.toggle('is-connected', isConnected);
}

function leave(message = '') {
  watcher?.abort();
  watcher = null;
  session = null;
  api.clearAuth();
  if (dialog.open) dialog.close();
  byId('search').value = '';
  byId('candidates-error').textContent = '';
  candidateList.update([]);
  byId('login-error').textContent = message;
  byId('supervising').hidden = true;
  byId('login').hidden = false;
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  byId('login-error').textContent = '';
  try {
    await api.login(Object.fromEntries(new FormData(loginForm)));
    loginForm.reset();
    supervise();
  } catch (error) {
    api.clearAuth();
    byId('login-error').textContent =
      LOGIN_ERRORS[error.code] ??
      (error.status < 500 ? 'Les informations saisies sont incorrectes.' : 'Une erreur a eu lieu. Merci de réessayer.');
  }
});
byId('search').addEventListener('input', () => session && render());
byId('quit').addEventListener('click', () => leave());
byId('alert-dismiss').addEventListener('click', dismissAlert);
byId('alert-close').addEventListener('click', () => dialog.close());

if (api.getSupervisedSessionId()) {
  supervise();
} else {
  byId('login').hidden = false;
}
