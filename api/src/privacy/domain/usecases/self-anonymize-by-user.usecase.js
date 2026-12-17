import { ForbiddenAccess, UserAlreadyAnonymizedError } from '../../../shared/domain/errors.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { AuditLoggingJob } from '../../../shared/domain/models/jobs/AuditLoggingJob.js';
import { createSelfDeleteUserAccountEmail } from '../emails/create-self-delete-user-account.email.js';

/**
 * @param{object} params
 * @param{number} params.userId
 * @returns {Promise<boolean>}
 */
export async function selfAnonymizeByUser({
  userId,
  locale,
  userRepository,
  emailRepository,
  anonymizeServices,
  eventJobPublisherService,
  auditLoggingJobRepository,
}) {
  const canAnonymize = await anonymizeServices.canSelfAnonymize({ userId });
  if (!canAnonymize) throw new ForbiddenAccess();

  // Keep a copy of email and firstName to send email to User after anonymization
  const { email, firstName, hasBeenAnonymised } = await userRepository.get(userId);

  if (hasBeenAnonymised) throw new UserAlreadyAnonymizedError();

  await eventJobPublisherService.publishEvent(new AnonymizeUsersEvent({ userId, updatedByUserId: userId }));

  await auditLoggingJobRepository.performAsync(
    AuditLoggingJob.forUser({
      client: 'PIX_APP',
      action: 'ANONYMIZATION',
      userId,
      updatedByUserId: userId,
      role: 'USER',
    }),
  );

  if (email) {
    await emailRepository.sendEmailAsync(
      createSelfDeleteUserAccountEmail({
        locale: locale,
        email,
        firstName,
      }),
    );
  }
}
