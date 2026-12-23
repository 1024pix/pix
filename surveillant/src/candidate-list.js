import { getFullName, getOngoingAlert, getStatusLabel } from './candidate.js';

const timeFormat = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' });

/**
 * Keeps one row per candidate and only touches what changed, so that an update never disturbs the invigilator.
 *
 * @param {HTMLElement} listElement
 * @param {{ onAlertClick: (candidateId: string) => void }} handlers
 */
export function createCandidateList(listElement, { onAlertClick }) {
  /** @type {Map<string, ReturnType<typeof createRow>>} */
  const rows = new Map();

  return {
    update(candidates) {
      const focused = document.activeElement;
      const candidateIds = new Set(candidates.map(({ id }) => id));

      for (const [id, row] of rows) {
        if (!candidateIds.has(id)) {
          row.element.remove();
          rows.delete(id);
        }
      }

      candidates.forEach((candidate, index) => {
        if (!rows.has(candidate.id))
          rows.set(
            candidate.id,
            createRow(() => onAlertClick(candidate.id)),
          );
        const row = rows.get(candidate.id);
        row.update(candidate);
        const elementAtIndex = listElement.children[index] ?? null;
        if (elementAtIndex !== row.element) listElement.insertBefore(row.element, elementAtIndex);
      });

      // Moving an element in the document makes it lose the focus
      if (focused !== document.activeElement && listElement.contains(focused)) focused.focus({ preventScroll: true });
    },
  };
}

function createRow(onAlertClick) {
  const element = document.createElement('li');
  const name = append(element, 'span', 'candidate-name');
  const status = append(element, 'span', 'candidate-status');
  const times = append(element, 'span', 'candidate-times');
  const alertButton = append(element, 'button', 'candidate-alert');
  alertButton.addEventListener('click', onAlertClick);

  return {
    element,
    update(candidate) {
      const alert = getOngoingAlert(candidate);
      setText(name, getFullName(candidate));
      setText(status, getStatusLabel(candidate));
      setText(times, formatTimes(candidate));
      setText(alertButton, alert === 'companion' ? 'Extension non détectée' : 'Signalement en cours');
      alertButton.setAttribute('aria-label', `${alertButton.textContent} : ${getFullName(candidate)}`);
      alertButton.hidden = !alert;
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
