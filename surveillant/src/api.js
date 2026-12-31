const STORAGE_KEY = 'pix-surveillant';
const TOKEN_MARGIN_MS = 60_000;

let auth = JSON.parse(globalThis.sessionStorage?.getItem(STORAGE_KEY) ?? 'null');
let pendingRefresh = null;

export class ApiError extends Error {
  constructor(status, code) {
    super(`API error ${status}`);
    this.status = status;
    this.code = code;
  }
}

export function getSupervisedSessionId() {
  return auth?.sessionId ?? null;
}

export function clearAuth() {
  auth = null;
  sessionStorage.removeItem(STORAGE_KEY);
}

export async function login({ username, password, sessionId, invigilatorPassword }) {
  await requestToken({ grant_type: 'password', username, password });
  await request('/api/sessions/supervise', {
    method: 'POST',
    body: {
      data: {
        id: sessionId,
        type: 'invigilator-authentications',
        attributes: {
          'session-id': sessionId,
          'invigilator-password': invigilatorPassword.trim().replace(/^C-/i, ''),
        },
      },
    },
  });
  saveAuth({ sessionId });
}

export async function getSession(sessionId) {
  const response = await request(`/api/sessions/${sessionId}/supervising`);
  return deserializeSession(await response.json());
}

export async function dismissLiveAlert({ sessionId, userId }) {
  await request(`/api/sessions/${sessionId}/candidates/${userId}/dismiss-live-alert`, { method: 'PATCH' });
}

export async function validateLiveAlert({ sessionId, userId, subcategory }) {
  await request(`/api/sessions/${sessionId}/candidates/${userId}/validate-live-alert`, {
    method: 'PATCH',
    body: { subcategory },
  });
}

export async function clearCompanionAlert({ sessionId, userId }) {
  await request(`/api/sessions/${sessionId}/users/${userId}/clear-companion-alert`, { method: 'PATCH' });
}

export async function authorizeToResume({ candidateId }) {
  await request(`/api/certification-candidates/${candidateId}/authorize-to-resume`, { method: 'POST' });
}

export async function endTest({ candidateId }) {
  await request(`/api/certification-candidates/${candidateId}/end-assessment-by-invigilator`, { method: 'PATCH' });
}

export async function setAuthorizedToStart({ candidateId, authorizedToStart }) {
  await request(`/api/certification-candidates/${candidateId}/authorize-to-start`, {
    method: 'POST',
    body: { 'authorized-to-start': authorizedToStart },
  });
}

export async function openSessionEvents(sessionId, signal) {
  return fetch(`/api/sessions/${sessionId}/supervising/events`, {
    headers: { Authorization: `Bearer ${await getAccessToken()}` },
    signal,
  });
}

export function deserializeSession({ data, included = [] }) {
  return {
    id: data.id,
    ...camelizeKeys(data.attributes),
    candidates: included.map(({ id, attributes }) => ({ id, ...camelizeKeys(attributes) })),
  };
}

async function request(url, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${await getAccessToken()}` };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  if (!response.ok) throw await toApiError(response);
  return response;
}

async function getAccessToken() {
  if (Date.now() > auth.expiresAt - TOKEN_MARGIN_MS) {
    pendingRefresh ??= requestToken({ grant_type: 'refresh_token', refresh_token: auth.refreshToken }).finally(() => {
      pendingRefresh = null;
    });
    await pendingRefresh;
  }
  return auth.accessToken;
}

async function requestToken(params) {
  const response = await fetch('/api/token', { method: 'POST', body: new URLSearchParams(params) });
  if (!response.ok) throw await toApiError(response);
  const token = await response.json();
  saveAuth({
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: Date.now() + token.expires_in * 1000,
  });
}

function saveAuth(values) {
  auth = { ...auth, ...values };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

async function toApiError(response) {
  const body = await response.json().catch(() => null);
  return new ApiError(response.status, body?.errors?.[0]?.code);
}

function camelizeKeys(object) {
  return Object.fromEntries(
    Object.entries(object).map(([key, value]) => [
      key.replaceAll(/-(\w)/g, (_, letter) => letter.toUpperCase()),
      value,
    ]),
  );
}
