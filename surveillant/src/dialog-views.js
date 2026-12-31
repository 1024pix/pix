import { getAlertReasons } from './alert-reasons.js';
import { canEndTest, canResumeTest, getOngoingAlert } from './candidate.js';

const REFRESH_INSTRUCTION = 'Indiquez au candidat de rafraîchir sa page.';

/**
 * Each view describes what the dialog shows for a candidate:
 * - `isAvailable` tells whether it still makes sense, as the session may change while the dialog is open
 * - an action either goes to another view (`goTo`), or calls the API (`run`) then shows `success`
 */
export const VIEWS = {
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
