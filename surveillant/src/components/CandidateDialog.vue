<script setup>
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';

import * as api from '../api.js';
import { getFullName } from '../candidate.js';
import { VIEWS } from '../dialog-views.js';

const DEFAULT_ERROR = 'Une erreur a eu lieu. Merci de réessayer.';

// Mounted when the dialog opens, unmounted when it closes: its state never outlives an opening
const props = defineProps({
  session: { type: Object, required: true },
  openedCandidate: { type: Object, required: true },
  initialViewName: { type: String, required: true },
  // Not an event: those are ignored once the dialog is unmounted, even if an action was still running
  onDone: { type: Function, required: true },
});
const emit = defineEmits(['close']);

const viewName = ref(props.initialViewName);
const error = ref('');
// Once an action is done, the dialog only shows its outcome, whatever happens in the session
const success = ref(null);
// While an action is running, the dialog ignores the updates of the session
const runningCandidate = shallowRef(null);
const dialog = useTemplateRef('dialog');
const form = useTemplateRef('form');
const title = useTemplateRef('title');

const view = computed(() => VIEWS[viewName.value]);
const candidate = computed(
  () => runningCandidate.value ?? props.session.candidates.find(({ id }) => id === props.openedCandidate.id),
);
const isAvailable = computed(() => Boolean(candidate.value) && view.value.isAvailable(candidate.value));
const canAct = computed(() => isAvailable.value && !success.value);
const reasons = computed(() => (canAct.value && view.value.getReasons?.(candidate.value)) || []);
const actions = computed(() => (canAct.value ? view.value.getActions(candidate.value) : []));
const message = computed(
  () =>
    success.value ??
    (isAvailable.value ? view.value.message : "Cette action n'est plus possible : la situation a changé."),
);

onMounted(() => {
  dialog.value.showModal();
  title.value.focus();
});

// Whenever the content changes, start reading it from the title
watch(
  () => JSON.stringify([viewName.value, message.value, reasons.value, actions.value]),
  () => title.value.focus(),
  { flush: 'post' },
);

async function trigger(action) {
  if (action.goTo) {
    error.value = '';
    viewName.value = action.goTo;
    return;
  }
  if (runningCandidate.value) return;
  if (action.needsReason && !form.value.reportValidity()) return;

  const { id: candidateId, userId } = candidate.value;
  runningCandidate.value = candidate.value;
  error.value = '';
  try {
    const reason = new FormData(form.value).get('reason');
    await action.run(api, { sessionId: props.session.id, candidateId, userId }, reason);
    success.value = action.success;
  } catch ({ code }) {
    error.value = action.errors?.[code] ?? DEFAULT_ERROR;
  } finally {
    runningCandidate.value = null;
    props.onDone();
  }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="candidate-dialog-title" @close="emit('close')">
    <form ref="form" @submit.prevent>
      <h2 id="candidate-dialog-title" ref="title" tabindex="-1">
        {{ view.title(getFullName(candidate ?? openedCandidate)) }}
      </h2>
      <p>{{ message }}</p>
      <fieldset v-if="reasons.length > 0" data-dialog="reasons">
        <legend>Motif du signalement</legend>
        <div data-dialog="reasons-list">
          <label v-for="{ value, label } in reasons" :key="value">
            <input type="radio" name="reason" :value="value" required />
            {{ label }}
          </label>
        </div>
      </fieldset>
      <p class="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button
          v-for="action in actions"
          :key="action.label"
          type="button"
          :class="action.className"
          @click="trigger(action)"
        >
          {{ action.label }}
        </button>
        <button type="button" class="secondary" @click="dialog.close()">{{ canAct ? 'Annuler' : 'Fermer' }}</button>
      </div>
    </form>
  </dialog>
</template>
