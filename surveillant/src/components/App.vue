<script setup>
import { ref } from 'vue';

import * as api from '../api.js';
import Login from './Login.vue';
import Supervising from './Supervising.vue';

const sessionId = ref(api.getSupervisedSessionId());
const leaveMessage = ref('');

function supervise() {
  sessionId.value = api.getSupervisedSessionId();
}

function leave(message = '') {
  api.clearAuth();
  leaveMessage.value = message;
  sessionId.value = null;
}
</script>

<template>
  <Login v-if="sessionId === null" :initial-error="leaveMessage" @login="supervise" />
  <Supervising v-else :session-id="sessionId" @leave="leave" />
</template>
