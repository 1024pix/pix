<script setup>
import { ref } from 'vue';

import * as api from '../api.js';

const LOGIN_ERRORS = {
  CERTIFICATION_CENTER_IS_ARCHIVED: 'Le centre de certification est désactivé.',
  SESSION_FINALIZED: "La session a été finalisée. L'accès à son espace surveillant n'est plus possible.",
  SESSION_NOT_JOINABLE: "La session n'est pas encore accessible.",
};

const props = defineProps({ initialError: { type: String, default: '' } });
const emit = defineEmits(['login']);

const error = ref(props.initialError);

async function submit(event) {
  const values = Object.fromEntries(new FormData(event.currentTarget));
  error.value = '';
  try {
    await api.login(values);
    emit('login');
  } catch ({ code, status }) {
    api.clearAuth();
    error.value =
      LOGIN_ERRORS[code] ??
      (status < 500 ? 'Les informations saisies sont incorrectes.' : 'Une erreur a eu lieu. Merci de réessayer.');
  }
}
</script>

<template>
  <main class="login">
    <h1>Espace surveillant</h1>
    <form @submit.prevent="submit">
      <fieldset>
        <legend>Mon compte Pix</legend>
        <label>Adresse e-mail ou identifiant <input name="username" autocomplete="username" required /></label>
        <label>
          Mot de passe
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
      </fieldset>
      <fieldset>
        <legend>Session à surveiller</legend>
        <label>Numéro de la session <input name="sessionId" inputmode="numeric" pattern="[0-9]+" required /></label>
        <label>
          Mot de passe de la session
          <input name="invigilatorPassword" autocomplete="off" placeholder="C-XXXXXX" required />
        </label>
      </fieldset>
      <p class="error" role="alert">{{ error }}</p>
      <button>Surveiller la session</button>
    </form>
  </main>
</template>
