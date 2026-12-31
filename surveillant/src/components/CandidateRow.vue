<script setup>
import { computed } from 'vue';

import { canConfirmPresence, canEndTest, getFullName, getOngoingAlert, getStatusLabel } from '../candidate.js';

// Birthdates have no time: without UTC, they could be displayed as the day before
const birthdateFormat = new Intl.DateTimeFormat('fr', { dateStyle: 'short', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' });

const props = defineProps({
  candidate: { type: Object, required: true },
  session: { type: Object, required: true },
});
const emit = defineEmits(['alertClick', 'presenceClick', 'optionsClick']);

const name = computed(() => getFullName(props.candidate));
const alert = computed(() => getOngoingAlert(props.candidate));
const alertLabel = computed(() => (alert.value === 'companion' ? 'Extension non détectée' : 'Gérer le signalement'));
const presenceLabel = computed(() =>
  props.candidate.authorizedToStart ? 'Annuler la confirmation' : 'Confirmer la présence',
);

function formatTimes({ startDateTime, theoricalEndDateTime }) {
  if (!startDateTime || !theoricalEndDateTime) return '';
  return `${timeFormat.format(new Date(startDateTime))} – ${timeFormat.format(new Date(theoricalEndDateTime))}`;
}
</script>

<template>
  <li :class="{ 'has-alert': alert }" :data-candidate-id="candidate.id">
    <span class="candidate-identity">
      <span class="candidate-name">{{ name }}</span>
      <span class="candidate-birthdate">
        Date de naissance : {{ birthdateFormat.format(new Date(candidate.birthdate)) }}
      </span>
    </span>
    <span class="candidate-status">{{ getStatusLabel(candidate) }}</span>
    <span class="candidate-times">{{ formatTimes(candidate) }}</span>
    <div class="candidate-actions">
      <button v-if="alert" class="candidate-alert" :aria-label="`${alertLabel} : ${name}`" @click="emit('alertClick')">
        {{ alertLabel }}
      </button>
      <button
        v-if="canConfirmPresence(candidate, session)"
        :class="['candidate-presence', { secondary: candidate.authorizedToStart }]"
        :aria-label="`${presenceLabel} : ${name}`"
        @click="emit('presenceClick')"
      >
        {{ presenceLabel }}
      </button>
      <button
        v-if="canEndTest(candidate)"
        class="candidate-options secondary"
        :aria-label="`Options : ${name}`"
        @click="emit('optionsClick')"
      >
        Options
      </button>
    </div>
  </li>
</template>
