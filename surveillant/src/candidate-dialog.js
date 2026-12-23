import { getAlertReasons } from './alert-reasons.js';
import { canEndTest, canResumeTest, getFullName, getOngoingAlert } from './candidate.js';

const DEFAULT_ERROR = 'Une erreur a eu lieu. Merci de réessayer.';
const REFRESH_INSTRUCTION = 'Indiquez au candidat de rafraîchir sa page.';

/**
 * Each view describes what the dialog shows for a candidate:
 * - `isAvailable` tells whether it still makes sense, as the session may change while the dialog is open
 * - an action either goes to another view (`goTo`), or calls the API (`run`) then shows `success`
 */
const VIEWS = {
  options: {
    title: (name) => `Options pour ${name}`,
    isAvailable: canEndTest,
    getActions: (candidate) => [
      ...(canResumeTest(candidate) ? [{ label: 'Autoriser la reprise du test', goTo: 'resume' }] : []),
      { label: 'Terminer le test', goTo: 'end', className: 'danger' },
    ],
  },
  challenge: {
    title: (name) => `Signalement de ${name}`,
    message:
      'Refuser le signalement permet la reprise de la question en cours. ' +
      'Sélectionnez un motif pour valider le signalement et permettre le changement de question.',
    isAvailable: (candidate) => getOngoingAlert(candidate) === 'challenge',
    getReasons: ({ challengeLiveAlert }) => getAlertReasons(challengeLiveAlert),
    getActions: () => [
      {
        label: 'Valider le signalement',
        needsReason: true,
        run: (api, { sessionId, userId }, subcategory) => api.validateLiveAlert({ sessionId, userId, subcategory }),
        success: `Le signalement a bien été validé. ${REFRESH_INSTRUCTION}`,
        errors: {
          ALREADY_ANSWERED_ERROR: 'Le candidat a répondu à cette question. Cette alerte sera ignorée.',
        },
      },
      {
        label: 'Refuser le signalement',
        className: 'danger',
        run: (api, { sessionId, userId }) => api.dismissLiveAlert({ sessionId, userId }),
        success: `Le signalement a bien été refusé. ${REFRESH_INSTRUCTION}`,
      },
    ],
  },
  companion: {
    title: (name) => `Confirmer que ${name} a bien l'extension ?`,
    message: "Cette action permettra au candidat de reprendre son test à l'endroit où il l'avait quitté.",
    isAvailable: (candidate) => getOngoingAlert(candidate) === 'companion',
    getActions: () => [
      {
        label: "Confirmer la présence de l'extension",
        run: (api, { sessionId, userId }) => api.clearCompanionAlert({ sessionId, userId }),
        success: `Le signalement a bien été traité. ${REFRESH_INSTRUCTION}`,
      },
    ],
  },
  resume: {
    title: (name) => `Autoriser ${name} à reprendre son test ?`,
    message:
      'Si le candidat a fermé la fenêtre de son test (par erreur, ou à cause d’un problème technique) et est ' +
      'toujours présent dans la salle, vous pouvez lui permettre de reprendre son test à l’endroit où il l’avait quitté.',
    isAvailable: canResumeTest,
    getActions: () => [
      {
        label: "Je confirme l'autorisation",
        run: (api, { candidateId }) => api.authorizeToResume({ candidateId }),
        success: 'Le candidat peut reprendre son test de certification.',
      },
    ],
  },
  end: {
    title: (name) => `Terminer le test de ${name} ?`,
    message: 'Attention : cette action entraîne la fin de son test de certification et est irréversible.',
    isAvailable: canEndTest,
    getActions: () => [
      {
        label: 'Terminer le test',
        className: 'danger',
        run: (api, { candidateId }) => api.endTest({ candidateId }),
        success: 'Le test du candidat est terminé.',
      },
    ],
  },
};

/**
 * @param {HTMLDialogElement} dialog
 * @param {{ api: object, getSession: () => object | null, onDone: () => void, onClose: (candidateId: string) => void }} dependencies
 */
export function createCandidateDialog(dialog, { api, getSession, onDone, onClose }) {
  const find = (name) => dialog.querySelector(`[data-dialog="${name}"]`);
  const form = dialog.querySelector('form');
  let candidateId = null;
  let viewName = null;
  let renderedKey = null;
  // Once an action is done, the dialog only shows its outcome, whatever happens in the session
  let isDone = false;
  let isRunning = false;
  // Tells whether the dialog was closed, then maybe opened for someone else, while an action was running
  let openingId = 0;

  form.addEventListener('submit', (event) => event.preventDefault());
  dialog.addEventListener('close', () => {
    openingId++;
    isRunning = false;
    onClose(candidateId);
  });

  function open(id, name) {
    candidateId = id;
    show(name);
    if (!dialog.open) dialog.showModal();
    find('title').focus();
  }

  function show(name) {
    viewName = name;
    renderedKey = null;
    isDone = false;
    find('error').textContent = '';
    update();
    find('title').focus();
  }

  /** To be called when the session changes: does nothing unless what is displayed is outdated */
  function update() {
    if (isDone || isRunning) return;
    const candidate = getSession().candidates.find(({ id }) => id === candidateId);
    const view = VIEWS[viewName];
    const isAvailable = Boolean(candidate) && view.isAvailable(candidate);
    const reasons = (isAvailable && view.getReasons?.(candidate)) || [];
    const actions = isAvailable ? view.getActions(candidate) : [];

    const key = JSON.stringify([isAvailable, reasons, actions]);
    if (key === renderedKey) return;
    const isOutdated = renderedKey !== null;
    renderedKey = key;

    if (candidate) find('title').textContent = view.title(getFullName(candidate));
    render({
      message: isAvailable ? (view.message ?? '') : "Cette action n'est plus possible : la situation a changé.",
      reasons,
      actions,
      closeLabel: isAvailable ? 'Annuler' : 'Fermer',
    });
    if (isOutdated) find('title').focus();
  }

  function render({ message, reasons, actions, closeLabel }) {
    find('message').textContent = message;
    find('reasons').hidden = reasons.length === 0;
    find('reasons-list').replaceChildren(...reasons.map(createReason));
    find('actions').replaceChildren(
      ...actions.map((action) => createButton(action.label, action.className, () => trigger(action))),
      createButton(closeLabel, 'secondary', () => dialog.close()),
    );
  }

  async function trigger(action) {
    if (action.goTo) return show(action.goTo);
    if (isRunning) return;
    if (action.needsReason && !form.reportValidity()) return;

    isRunning = true;
    const currentOpeningId = openingId;
    const isStillOpen = () => openingId === currentOpeningId;
    find('error').textContent = '';
    const { userId } = getSession().candidates.find(({ id }) => id === candidateId);
    try {
      const reason = new FormData(form).get('reason');
      await action.run(api, { sessionId: getSession().id, candidateId, userId }, reason);
      if (!isStillOpen()) return;
      isDone = true;
      render({ message: action.success, reasons: [], actions: [], closeLabel: 'Fermer' });
      find('title').focus();
    } catch (error) {
      if (isStillOpen()) find('error').textContent = action.errors?.[error.code] ?? DEFAULT_ERROR;
    } finally {
      if (isStillOpen()) isRunning = false;
      onDone();
    }
  }

  return {
    open,
    update() {
      if (dialog.open) update();
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
}

function createReason({ value, label }) {
  const element = document.createElement('label');
  const input = document.createElement('input');
  Object.assign(input, { type: 'radio', name: 'reason', value, required: true });
  element.append(input, label);
  return element;
}

function createButton(label, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (className) button.className = className;
  button.addEventListener('click', onClick);
  return button;
}
