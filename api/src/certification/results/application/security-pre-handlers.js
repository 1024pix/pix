import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import * as securityRepository from '../infrastructure/repositories/security-repository.ts';

async function checkUserOwnsCertificationCourse(request, h, dependencies = { securityRepository }) {
  if (!request.auth.credentials || !request.auth.credentials.userId) {
    return securityPreHandlers.replyForbiddenError(h);
  }

  const userId = request.auth.credentials.userId;
  const certificationCourseId = request.params.certificationCourseId;

  const isLinkedToUser = await dependencies.securityRepository.isCertificationCourseLinkedToUser({
    certificationCourseId,
    userId,
  });
  return isLinkedToUser ? h.response(true) : securityPreHandlers.replyForbiddenError(h);
}

export const resultsSecurityPreHandlers = {
  checkUserOwnsCertificationCourse,
};
