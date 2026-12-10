import { PIX_ADMIN } from '../../../shared/constants.js';
import { UserAlreadyAnonymizedError } from '../../../shared/domain/errors.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../shared/domain/models/jobs/AuditLoggingJob.js';

/**
 * @param params
 * @param {string} params.userId
 * @param {string} params.updatedByUserId
 * @param {boolean} params.force
 * @returns {Promise<void>}
 */
export const anonymizeUser = async function ({
  userId,
  updatedByUserId,
  force,
  userRepository,
  eventJobPublisherService,
  auditLoggingJobRepository,
}) {
  if (!force) {
    const targetUser = await userRepository.get(userId);
    if (targetUser.hasBeenAnonymised) {
      throw new UserAlreadyAnonymizedError();
    }
  }

  await eventJobPublisherService.publishEvent(new AnonymizeUsersEvent({ userId, updatedByUserId }));

  await auditLoggingJobRepository.performAsync(
    AuditLoggingJob.forUser({
      client: 'SCRIPT',
      action: 'ANONYMIZATION',
      userId,
      updatedByUserId,
      role: PIX_ADMIN.ROLES.SUPER_ADMIN,
    }),
  );
};
