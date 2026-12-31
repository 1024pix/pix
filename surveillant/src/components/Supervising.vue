<script setup>
import { computed, onBeforeUpdate, onUpdated, ref, shallowRef, useTemplateRef } from 'vue';

import * as api from '../api.js';
import { getFullName, getOngoingAlert, matchesSearch } from '../candidate.js';
import { useSupervisedSession } from '../use-supervised-session.js';
import CandidateDialog from './CandidateDialog.vue';
import CandidateRow from './CandidateRow.vue';

const props = defineProps({ sessionId: { type: String, required: true } });
const emit = defineEmits(['leave']);

const search = ref('');
const error = ref('');
const announcement = shallowRef({ id: 0, message: '' });
const dialog = shallowRef(null);
const pendingPresences = new Set();
const title = useTemplateRef('title');
const list = useTemplateRef('list');

const { session, isConnected, refresh } = useSupervisedSession(props.sessionId, {
  onNewAlerts: (candidates) => {
    announcement.value = {
      id: announcement.value.id + 1,
      message: `Nouveau signalement : ${candidates.map(getFullName).join(', ')}`,
    };
  },
  onDenied: () => emit('leave', 'Votre accès à cette session a expiré.'),
});

const candidates = computed(() => session.value?.candidates ?? []);
const displayedCandidates = computed(() =>
  candidates.value.filter((candidate) => matchesSearch(candidate, search.value)),
);
const startedCount = computed(
  () => candidates.value.filter(({ assessmentStatus }) => assessmentStatus === 'started').length,
);

async function togglePresence(candidate) {
  // Not a disabled button, which would lose the focus
  if (pendingPresences.has(candidate.id)) return;
  pendingPresences.add(candidate.id);
  error.value = '';
  try {
    await api.setAuthorizedToStart({ candidateId: candidate.id, authorizedToStart: !candidate.authorizedToStart });
    await refresh();
  } catch {
    error.value = `La présence de ${getFullName(candidate)} n'a pas pu être modifiée. Merci de réessayer.`;
  } finally {
    pendingPresences.delete(candidate.id);
  }
}

function closeDialog() {
  const candidateId = dialog.value.candidate.id;
  dialog.value = null;
  // The browser gives the focus back to the button that opened the dialog, unless it is gone
  const { activeElement } = document;
  if (activeElement !== document.body && activeElement.checkVisibility()) return;
  const button = list.value.querySelector(`[data-candidate-id="${candidateId}"] button`);
  (button ?? title.value).focus();
}

// Moving an element in the document makes it lose the focus, and Vue does not give it back
let focused = null;
onBeforeUpdate(() => (focused = document.activeElement));
onUpdated(() => {
  if (focused !== document.activeElement && list.value.contains(focused)) focused.focus({ preventScroll: true });
});
</script>

<template>
  <main>
    <header class="session">
      <div>
        <h1><template v-if="session">Session {{ session.id }}</template></h1>
        <p>
          <template v-if="session">{{
            [session.address, `salle ${session.room}`, session.examiner].join(' · ')
          }}</template>
        </p>
      </div>
      <p :class="['connection', { 'is-connected': isConnected }]" role="status">
        {{ isConnected ? 'En direct' : 'Connexion en cours…' }}
      </p>
      <button class="secondary" @click="emit('leave')">Quitter</button>
    </header>
    <section aria-labelledby="candidates-title">
      <h2 id="candidates-title" ref="title" tabindex="-1">Candidats</h2>
      <label>Rechercher un candidat <input v-model="search" type="search" /></label>
      <p>
        <template v-if="session"
          >{{ candidates.length }} candidat(s), dont {{ startedCount }} en cours de test</template
        >
      </p>
      <p>
        Confirmez la présence de chaque candidat pour l'autoriser à commencer son test. La confirmation est valable 15
        minutes. Passé ce délai, elle doit être renouvelée si le candidat n'a pas commencé.
      </p>
      <p class="error" role="alert">{{ error }}</p>
      <ul ref="list" class="candidates">
        <CandidateRow
          v-for="candidate in displayedCandidates"
          :key="candidate.id"
          :candidate="candidate"
          :session="session"
          @alert-click="dialog = { candidate, viewName: getOngoingAlert(candidate) }"
          @presence-click="togglePresence(candidate)"
          @options-click="dialog = { candidate, viewName: 'options' }"
        />
      </ul>
    </section>
    <p class="visually-hidden" role="alert">
      <!-- With a new key, the same message is announced again -->
      <span :key="announcement.id">{{ announcement.message }}</span>
    </p>
    <CandidateDialog
      v-if="dialog"
      :session="session"
      :opened-candidate="dialog.candidate"
      :initial-view-name="dialog.viewName"
      :on-done="refresh"
      @close="closeDialog"
    />
  </main>
</template>
