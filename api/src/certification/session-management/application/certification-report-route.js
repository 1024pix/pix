import Joi from 'joi';

import { identifiersType } from '../../../shared/domain/types/identifiers-type.js';
import { certificationReportController } from './certification-report-controller.js';
import { sessionManagementSecurityPreHandlers } from './security-pre-handlers.js';

async function register(server) {
  server.route([
    {
      method: 'POST',
      path: '/api/certification-reports/{certificationCourseId}/certification-issue-reports',
      config: {
        pre: [
          {
            method:
              sessionManagementSecurityPreHandlers.checkUserIsMemberOfCertificationCenterSessionFromCertificationCourseId,
            assign: 'hasAuthorizationToAccessSessionsOfCertificationCenters',
          },
        ],
        validate: {
          params: Joi.object({
            certificationCourseId: identifiersType.certificationCourseId,
          }),
        },
        handler: certificationReportController.saveCertificationIssueReport,
        tags: ['api', 'certification-reports'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs qui sont membres du centre de certification**\n',
          "- Elle permet d'enregistrer un signalement relevé par un surveillant sur la certification d'un candidat",
        ],
      },
    },
  ]);
}

export const certificationReportRoute = {
  name: 'certification/session-management/certification-reports-api',
  register,
};
