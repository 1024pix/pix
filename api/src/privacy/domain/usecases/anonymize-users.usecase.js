import { PIX_ADMIN } from '../../../shared/constants.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../shared/domain/models/jobs/AuditLoggingJob.js';
import { child } from '../../../shared/infrastructure/utils/logger.js';

const logger = child('privacy:anonymize-users', { event: 'anonymize-users' });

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
  const users = await userRepository.getByIds(userIds);
  let userIdsToAnonymize;
  if (force) {
    const alreadyAnonymizedUsers = users.filter((user) => user.hasBeenAnonymised);
    if (alreadyAnonymizedUsers.length !== 0) {
      logger.warn(
        { userIds: alreadyAnonymizedUsers.map((user) => user.id) },
        'forcing anonymization of already anonymized users',
      );
    }

    userIdsToAnonymize = userIds;
  } else {
    const [alreadyAnonymizedUsers, usersToAnonymize] = partition(users, (user) => user.hasBeenAnonymised);
    if (alreadyAnonymizedUsers.length !== 0) {
      logger.warn(
        { userIds: alreadyAnonymizedUsers.map((user) => user.id) },
        'skipping anonymization of already anonymized users',
      );
    }

    userIdsToAnonymize = usersToAnonymize.map((user) => user.id);

    if (userIdsToAnonymize.length === 0) {
      return 0;
    }
  }

  await eventJobPublisherService.publishEvent(
    new AnonymizeUsersEvent({ userIds: userIdsToAnonymize, updatedByUserId }),
  );

  await auditLoggingJobRepository.performAsync(
    AuditLoggingJob.forUsers({
      client: 'SCRIPT',
      action: 'ANONYMIZATION',
      userIds: userIdsToAnonymize,
      updatedByUserId,
      role: PIX_ADMIN.ROLES.SUPER_ADMIN,
    }),
  );

  return userIdsToAnonymize.length;
};

function partition(array, predicate) {
  const trues = [];
  const falses = [];
  array.forEach((item) => (predicate(item) ? trues : falses).push(item));
  return [trues, falses];
}
