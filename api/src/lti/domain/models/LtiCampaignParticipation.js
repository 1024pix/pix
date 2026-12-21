import Joi from 'joi';

import { validateEntity } from '../../../shared/domain/validators/entity-validator.js';

export class LtiCampaignParticipation {
  /**
   * @param {object} args
   * @param {string} args.clientId
   * @param {string} args.platformUserSub
   * @param {number} args.campaignParticipationId
   * @param {object=} args.resourceLink
   * @param {object=} args.assignmentAndGradeService
   */
  constructor({ clientId, platformUserSub, campaignParticipationId, resourceLink, assignmentAndGradeService }) {
    this.clientId = clientId;
    this.platformUserSub = platformUserSub;
    this.campaignParticipationId = campaignParticipationId;
    this.resourceLink = resourceLink;
    this.assignmentAndGradeService = assignmentAndGradeService;

    validateEntity(
      Joi.object({
        platformUserSub: Joi.string().required(),
        clientId: Joi.string().required(),
        campaignParticipationId: Joi.number().required(),
        resourceLink: Joi.object().optional(),
        assignmentAndGradeService: Joi.object().optional(),
      }),
      this,
    );
  }
}
