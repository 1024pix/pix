import Joi from 'joi';

import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import { identifiersType } from '../../../shared/domain/types/identifiers-type.js';
import { responseObjectErrorDoc } from '../../../shared/infrastructure/open-api-doc/response-object-error-doc.js';
import { attachTargetProfileController } from './attach-target-profile-controller.js';

async function register(server) {
  server.route([
    {
      method: 'PUT',
      path: '/api/admin/complementary-certifications/{complementaryCertificationId}/badges',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
            assign: 'hasRoleSuperAdmin',
          },
        ],
        plugins: {
          'hapi-swagger': {
            produces: ['application/json'],
          },
        },
        validate: {
          params: Joi.object({
            complementaryCertificationId: identifiersType.complementaryCertificationId,
          }),
          payload: Joi.object({
            data: {
              attributes: {
                'target-profile-id': identifiersType.targetProfileId.optional(),
                'notify-organizations': Joi.boolean().required(),
                'complementary-certification-badges': Joi.array()
                  .items(
                    Joi.object({
                      data: {
                        attributes: Joi.object({
                          'badge-id': identifiersType.badgeId,
                          level: Joi.number().min(1).required(),
                          'image-url': Joi.string().required(),
                          label: Joi.string().required(),
                          'sticker-url': Joi.string().required(),
                          'certificate-message': Joi.string().empty(['', null]).optional(),
                          'temporary-certificate-message': Joi.string().empty(['', null]).optional(),
                          'minimum-earned-pix': Joi.number().empty(['', null]).optional(),
                        }),
                        relationships: Joi.object().required(),
                        type: Joi.string(),
                      },
                    }),
                  )
                  .required(),
              },
              type: Joi.string(),
            },
          }),
        },
        handler: attachTargetProfileController.attachTargetProfile,
        response: {
          failAction: 'ignore',
          status: {
            204: Joi.string().empty(''),
            400: responseObjectErrorDoc,
            401: responseObjectErrorDoc,
            403: responseObjectErrorDoc,
          },
        },
        tags: ['api', 'complementary-certification', 'badges'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs authentifiés**\n' +
            '- Elle permet de rattacher des badges certifiants à une certification complémentaire',
        ],
      },
    },
  ]);
}

export const attachTargetProfileRoute = { name: 'certification/configuration/attach-target-profile-api', register };
