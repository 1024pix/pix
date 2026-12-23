import { type Request } from '@hapi/hapi';
import { parseCookie, stringifySetCookie } from 'cookie';
import Joi from 'joi';
import ms from 'ms';

import { config } from '../../../../../config/config.js';
import { InvalidInputDataError } from '../../../../shared/domain/errors.js';
import { tokenService, tokenType } from '../../../../shared/domain/services/token-service.js';
import { validateEntity } from '../../../../shared/domain/validators/entity-validator.js';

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
  LTI_CLIENT_ID: 'https://pix.org/claims/lti_client_id',
  LTI_SUB: 'https://pix.org/claims/lti_sub',
  CAMPAIGN_ID: 'https://pix.org/claims/campaign_id',
  AGS_ENDPOINT: 'https://purl.imsglobal.org/spec/lti-ags/claim/endpoint',
  CORE_RESOURCELINK: 'https://purl.imsglobal.org/spec/lti/claim/resource_link',
});

type LtiCampaignParticipationTokenPayload = {
  [CLAIMS.LTI_CLIENT_ID]: string;
  [CLAIMS.LTI_SUB]: string;
  [CLAIMS.CAMPAIGN_ID]: string;
  [CLAIMS.AGS_ENDPOINT]?: object;
  [CLAIMS.CORE_RESOURCELINK]?: object;
};

export class LtiCampaignParticipationToken {
  clientId: string;
  platformUserSub: string;
  campaignId: number;
  resourceLink?: object;
  assignmentAndGradeService?: object;

  constructor({
    clientId,
    platformUserSub,
    campaignId,
    resourceLink,
    assignmentAndGradeService,
  }: {
    clientId: string;
    platformUserSub: string;
    campaignId: number | string;
    resourceLink?: object;
    assignmentAndGradeService?: object;
  }) {
    this.clientId = clientId;
    this.platformUserSub = platformUserSub;
    this.campaignId = Number(campaignId);
    this.resourceLink = resourceLink;
    this.assignmentAndGradeService = assignmentAndGradeService;

    validateEntity(
      Joi.object({
        platformUserSub: Joi.string().required(),
        clientId: Joi.string().required(),
        campaignId: Joi.number().required(),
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
        [CLAIMS.CORE_RESOURCELINK]: this.resourceLink,
        [CLAIMS.AGS_ENDPOINT]: this.assignmentAndGradeService,
      },
      config.authentication.secret!,
      config.lti.campaignParticipationTokenLifespan,
      { type: tokenType.JWT },
    );
  }

  /**
   * @throws {InvalidInputDataError} when the token is invalid, expired or not an LTI campaign participation
   */
  static decodeFromRequest(request: Request) {
    if (!request.headers.cookie) return undefined;

    const token = parseCookie(request.headers.cookie as string)[COOKIE_NAME];
    if (!token) return undefined;

    return LtiCampaignParticipationToken.#decode(token);
  }

  static #decode(token: string) {
    const decoded = tokenService.getDecodedToken<LtiCampaignParticipationTokenPayload>(
      token,
      config.authentication.secret,
      { expectedType: tokenType.JWT },
    );
    if (!decoded) throw new InvalidInputDataError();

    return new LtiCampaignParticipationToken({
      clientId: decoded[CLAIMS.LTI_CLIENT_ID],
      platformUserSub: decoded[CLAIMS.LTI_SUB],
      campaignId: decoded[CLAIMS.CAMPAIGN_ID],
      resourceLink: decoded[CLAIMS.CORE_RESOURCELINK],
      assignmentAndGradeService: decoded[CLAIMS.AGS_ENDPOINT],
    });
  }

  static setCookieHeaderForClearing() {
    return stringifySetCookie({
      ...COOKIE_CONFIG,
      value: '',
      maxAge: -1,
    });
  }

  static get CLAIMS() {
    return CLAIMS;
  }
}
