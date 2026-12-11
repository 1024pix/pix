import { stringifySetCookie } from 'cookie';
import Joi from 'joi';
import ms from 'ms';

import { config } from '../../../../config/config.js';
import { InvalidInputDataError } from '../../../shared/domain/errors.js';
import { tokenService, tokenType } from '../../../shared/domain/services/token-service.js';
import { validateEntity } from '../../../shared/domain/validators/entity-validator.js';
import { LTI_CLAIMS } from '../constants.js';

const COOKIE_NAME = 'ltiCampaignParticipation';

const COOKIE_CONFIG = Object.freeze({
  name: COOKIE_NAME,
  secure: true,
  httpOnly: true,
  sameSite: 'strict',
  path: '/api/campaign-participations',
  maxAge: ms(config.lti.campaignParticipationTokenLifespan) / 1000,
});

const CLAIMS = Object.freeze({
  LTI_SUB: 'https://pix.org/claims/lti_sub',
  LTI_CLIENT_ID: 'https://pix.org/claims/lti_client_id',
  CAMPAIGN_ID: 'https://pix.org/claims/campaign_id',
});

export class LtiCampaignParticipation {
  /**
   * @param {object} args
   * @param {string} args.clientId
   * @param {string} args.platformUserSub
   * @param {number} args.campaignId
   * @param {number} args.campaignParticipationId
   * @param {object=} args.resourceLink
   * @param {object=} args.assignmentAndGradeService
   */
  constructor({
    clientId,
    platformUserSub,
    campaignId,
    campaignParticipationId,
    resourceLink,
    assignmentAndGradeService,
  }) {
    this.clientId = clientId;
    this.platformUserSub = platformUserSub;
    this.campaignId = campaignId;
    this.campaignParticipationId = campaignParticipationId;
    this.resourceLink = resourceLink;
    this.assignmentAndGradeService = assignmentAndGradeService;

    validateEntity(
      Joi.object({
        platformUserSub: Joi.string().required(),
        clientId: Joi.string().required(),
        campaignId: Joi.number().required(),
        campaignParticipationId: Joi.number().optional(),
        resourceLink: Joi.object().optional(),
        assignmentAndGradeService: Joi.object().optional(),
      }),
      this,
    );
  }

  get encodedForSetCookieHeader() {
    return stringifySetCookie({
      ...COOKIE_CONFIG,
      value: this.#encoded,
    });
  }

  get #encoded() {
    return tokenService.encodeToken(
      {
        [CLAIMS.LTI_CLIENT_ID]: this.clientId,
        [CLAIMS.LTI_SUB]: this.platformUserSub,
        [CLAIMS.CAMPAIGN_ID]: this.campaignId,
        [LTI_CLAIMS.CORE_RESOURCELINK]: this.resourceLink,
        [LTI_CLAIMS.AGS_ENDPOINT]: this.assignmentAndGradeService,
      },
      config.authentication.secret,
      config.lti.campaignParticipationTokenLifespan,
      { type: tokenType.JWT },
    );
  }

  /**
   * @param {string} token
   * @returns {LtiCampaignParticipation}
   * @throws {InvalidInputDataError} when the token is invalid, expired or not an LTI user token
   */
  static decode(token) {
    const decoded = tokenService.getDecodedToken(token, config.authentication.secret, {
      expectedType: tokenType.JWT,
    });
    if (!decoded) throw new InvalidInputDataError();

    return new LtiCampaignParticipation({
      clientId: decoded[CLAIMS.LTI_CLIENT_ID],
      platformUserSub: decoded[CLAIMS.LTI_SUB],
      campaignId: decoded[CLAIMS.CAMPAIGN_ID],
      resourceLink: decoded[LTI_CLAIMS.CORE_RESOURCELINK],
      assignmentAndGradeService: decoded[LTI_CLAIMS.AGS_ENDPOINT],
    });
  }

  static setCookieHeaderForClearing() {
    return stringifySetCookie({
      ...COOKIE_CONFIG,
      value: '',
      maxAge: -1,
    });
  }

  static get cookieName() {
    return COOKIE_NAME;
  }

  static get CLAIMS() {
    return CLAIMS;
  }
}
