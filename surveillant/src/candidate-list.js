import { canConfirmPresence, canEndTest, getFullName, getOngoingAlert, getStatusLabel } from './candidate.js';

// Birthdates have no time: without UTC, they could be displayed as the day before
const birthdateFormat = new Intl.DateTimeFormat('fr', { dateStyle: 'short', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' });

/**
 * Keeps one row per candidate and only touches what changed, so that an update never disturbs the invigilator.
 *
 * @param {HTMLElement} listElement
 * @param {Record<'onAlertClick' | 'onPresenceClick' | 'onOptionsClick', (candidateId: string) => void>} handlers
 */
export function createCandidateList(listElement, { onAlertClick, onPresenceClick, onOptionsClick }) {
  /** @type {Map<string, ReturnType<typeof createRow>>} */
  const rows = new Map();

  return {
    update(candidates, session) {
      const focused = document.activeElement;
      const candidateIds = new Set(candidates.map(({ id }) => id));

      for (const [id, row] of rows) {
        if (!candidateIds.has(id)) {
          row.element.remove();
          rows.delete(id);
        }
      }

      candidates.forEach((candidate, index) => {
        if (!rows.has(candidate.id)) {
          rows.set(
            candidate.id,
            createRow({
              onAlertClick: () => onAlertClick(candidate.id),
              onPresenceClick: () => onPresenceClick(candidate.id),
              onOptionsClick: () => onOptionsClick(candidate.id),
            }),
          );
        }
        const row = rows.get(candidate.id);
        row.update(candidate, session);
        const elementAtIndex = listElement.children[index] ?? null;
        if (elementAtIndex !== row.element) listElement.insertBefore(row.element, elementAtIndex);
      });

      // Moving an element in the document makes it lose the focus
      if (focused !== document.activeElement && listElement.contains(focused)) focused.focus({ preventScroll: true });
    },

    /** @returns {boolean} whether there was something to focus */
    focus(candidateId) {
      const button = rows.get(candidateId)?.element.querySelector('button:not([hidden])');
      button?.focus();
      return Boolean(button);
    },
  };
}

function createRow({ onAlertClick, onPresenceClick, onOptionsClick }) {
  const element = document.createElement('li');
  const identity = append(element, 'span', 'candidate-identity');
  const name = append(identity, 'span', 'candidate-name');
  const birthdate = append(identity, 'span', 'candidate-birthdate');
  const status = append(element, 'span', 'candidate-status');
  const times = append(element, 'span', 'candidate-times');
  const actions = append(element, 'div', 'candidate-actions');
  const alertButton = append(actions, 'button', 'candidate-alert');
  alertButton.addEventListener('click', onAlertClick);
  const presenceButton = append(actions, 'button', 'candidate-presence');
  presenceButton.addEventListener('click', onPresenceClick);
  const optionsButton = append(actions, 'button', 'candidate-options secondary');
  optionsButton.textContent = 'Options';
  optionsButton.addEventListener('click', onOptionsClick);

  return {
    element,
    update(candidate, session) {
      const alert = getOngoingAlert(candidate);
      setText(name, getFullName(candidate));
      setText(birthdate, `Date de naissance : ${birthdateFormat.format(new Date(candidate.birthdate))}`);
      setText(status, getStatusLabel(candidate));
      setText(times, formatTimes(candidate));
      setText(alertButton, alert === 'companion' ? 'Extension non détectée' : 'Gérer le signalement');
      alertButton.setAttribute('aria-label', `${alertButton.textContent} : ${getFullName(candidate)}`);
      alertButton.hidden = !alert;
      setText(presenceButton, candidate.authorizedToStart ? 'Annuler la confirmation' : 'Confirmer la présence');
      presenceButton.setAttribute('aria-label', `${presenceButton.textContent} : ${getFullName(candidate)}`);
      presenceButton.classList.toggle('secondary', Boolean(candidate.authorizedToStart));
      presenceButton.hidden = !canConfirmPresence(candidate, session);
      optionsButton.setAttribute('aria-label', `Options : ${getFullName(candidate)}`);
      optionsButton.hidden = !canEndTest(candidate);
      element.classList.toggle('has-alert', Boolean(alert));
    },
  };
}

function formatTimes({ startDateTime, theoricalEndDateTime }) {
  if (!startDateTime || !theoricalEndDateTime) return '';
  return `${timeFormat.format(new Date(startDateTime))} – ${timeFormat.format(new Date(theoricalEndDateTime))}`;
}

function append(parent, tagName, className) {
  const element = document.createElement(tagName);
  element.className = className;
  parent.append(element);
  return element;
}

// Always textContent, never innerHTML: names come from the certification centers
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
