import { PIX_ADMIN } from '../../../shared/constants.js';
import { UserAlreadyAnonymizedError } from '../../../shared/domain/errors.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../shared/domain/models/jobs/AuditLoggingJob.js';

/**
 * @param params
 * @param {string[]} params.userIds
 * @param {string} params.updatedByUserId
 * @param {boolean} params.force
 * @returns {Promise<void>}
 */
export const anonymizeUsers = async function ({
  userIds,
  updatedByUserId,
  force,
  userRepository,
  eventJobPublisherService,
  auditLoggingJobRepository,
}) {
  if (!force) {
    const targetUsers = await userRepository.getByIds(userIds);
    if (targetUsers.some((targetUser) => targetUser.hasBeenAnonymised)) {
      throw new UserAlreadyAnonymizedError();
    }
  }

  await eventJobPublisherService.publishEvent(new AnonymizeUsersEvent({ userIds, updatedByUserId }));

  await auditLoggingJobRepository.performAsync(
    AuditLoggingJob.forUsers({
      client: 'SCRIPT',
      action: 'ANONYMIZATION',
      userIds,
      updatedByUserId,
      role: PIX_ADMIN.ROLES.SUPER_ADMIN,
    }),
  );
};
