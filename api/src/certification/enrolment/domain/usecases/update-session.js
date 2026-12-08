/**
 * @typedef {import('./index.js').SessionRepository} SessionRepository*
 */

import { NotFoundError } from '../../../../shared/domain/errors.js';
import { SessionAlreadyStartedError } from '../errors.js';

/**
 * @param {object} params
 * @param {number} params.sessionId
 * @param {string} params.address
 * @param {string} params.room
 * @param {string} params.date
 * @param {string} params.time
 * @param {string} params.examiner
 * @param {string | null} [params.description]
 * @param {SessionRepository} params.sessionRepository
 */
export async function updateSession({
  sessionId,
  address,
  room,
  date,
  time,
  examiner,
  description,
  sessionRepository,
}) {
  const session = await sessionRepository.get({ id: sessionId });

  if (!session) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  if (session.hasStartedCertifications()) {
    throw new SessionAlreadyStartedError();
  }

  session.updateInfo({ address, room, date, time, examiner, description });

  await sessionRepository.updateInfo({
    id: sessionId,
    address,
    room,
    date,
    time,
    examiner,
    description,
  });

  return session;
}
