import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deserializeSession } from '../src/api.js';
import { getAlertReasons } from '../src/alert-reasons.js';
import {
  canConfirmPresence,
  canEndTest,
  canResumeTest,
  getStatusLabel,
  findNewAlerts,
  getOngoingAlert,
  matchesSearch,
} from '../src/candidate.js';
import { coalesce } from '../src/coalesce.js';

const alerting = { id: '1', challengeLiveAlert: { status: 'ongoing' } };
const calm = { id: '2', challengeLiveAlert: null };

test('deserializes the candidates of the session', () => {
  const session = deserializeSession({
    data: { id: '12', attributes: { 'access-code': 'ABC123' } },
    included: [{ id: '1', attributes: { 'first-name': 'Ada', 'challenge-live-alert': { status: 'ongoing' } } }],
  });

  assert.deepEqual(session, {
    id: '12',
    accessCode: 'ABC123',
    candidates: [{ id: '1', firstName: 'Ada', challengeLiveAlert: { status: 'ongoing' } }],
  });
});

test('detects both kinds of alerts', () => {
  assert.equal(getOngoingAlert(alerting), 'challenge');
  assert.equal(getOngoingAlert({ companionLiveAlert: { status: 'ONGOING' } }), 'companion');
  assert.equal(getOngoingAlert(calm), null);
});

test('only finds the alerts that were not there before', () => {
  assert.deepEqual(findNewAlerts([alerting, calm], [alerting, { ...alerting, id: '2' }]), [{ ...alerting, id: '2' }]);
});

test('only allows to confirm the presence before the test starts and the session expires', () => {
  assert.equal(canConfirmPresence({ assessmentStatus: null }, { hasExpired: false }), true);
  assert.equal(canConfirmPresence({ assessmentStatus: 'started' }, { hasExpired: false }), false);
  assert.equal(canConfirmPresence({ assessmentStatus: null }, { hasExpired: true }), false);
});

test('only allows to resume a test during its duration, but to end it anytime', () => {
  const playing = { assessmentStatus: 'started', hasExceededCertificationDuration: false };
  const overtime = { assessmentStatus: 'started', hasExceededCertificationDuration: true };
  const ended = { assessmentStatus: 'endedByInvigilator' };

  assert.deepEqual([playing, overtime, ended].map(canResumeTest), [true, false, false]);
  assert.deepEqual([playing, overtime, ended].map(canEndTest), [true, true, false]);
  assert.deepEqual([playing, overtime, ended].map(getStatusLabel), ['En cours', 'Temps écoulé', 'Terminé']);
});

test('only offers the reasons that match the question', () => {
  const values = getAlertReasons({ hasImage: true, hasEmbed: false, hasAttachment: false, isFocus: false }).map(
    ({ value }) => value,
  );

  assert.equal(values.length, 7);
  assert.equal(values[0], 'IMAGE_NOT_DISPLAYING');
  assert.equal(values.includes('EMBED_NOT_WORKING'), false);
});

test('searches by first or last name, ignoring case and accents', () => {
  const candidate = { firstName: 'Élodie', lastName: 'Martin' };
  assert.equal(matchesSearch(candidate, 'elo'), true);
  assert.equal(matchesSearch(candidate, 'martin é'), true);
  assert.equal(matchesSearch(candidate, 'dupont'), false);
  assert.equal(matchesSearch(candidate, ''), true);
});

test('coalesces the calls made during a run into a single extra run', async () => {
  let runs = 0;
  const run = coalesce(async () => {
    runs++;
    await null;
  });

  await Promise.all([run(), run(), run()]);

  assert.equal(runs, 2);
});
