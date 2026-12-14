import { stringifySetCookie } from 'cookie';
import Joi from 'joi';
import ms from 'ms';

import { config } from '../../../../config/config.js';
import { InvalidInputDataError } from '../../../shared/domain/errors.js';
import { tokenService } from '../../../shared/domain/services/token-service.js';
import { validateEntity } from '../../../shared/domain/validators/entity-validator.js';
import { LTI_CLAIMS } from '../constants.js';

const COOKIE_NAME = 'jwtLtiDeepLinking';

const COOKIE_CONFIG = Object.freeze({
  name: COOKIE_NAME,
  secure: true,
  httpOnly: true,
  sameSite: 'none',
  partitioned: true,
  path: '/api/lti',
  maxAge: ms(config.lti.deepLinkingAccessTokenLifespan) / 1000,
});

const CLAIMS = Object.freeze({
  ORGANIZATION_IDS: 'https://pix.org/claims/organization_ids',
});

export class LtiDeepLinkingAccessToken {
  /**
   * @param {object} args
   * @param {number[]} args.organizationIds
   * @param {string} args.clientId
   * @param {object} args.deepLinkingSettings
   * @param {string} args.scope
   * @param {string} args.audience
   * @param {string} args.sessionId
   */
  constructor({ organizationIds, clientId, deepLinkingSettings, scope, audience, sessionId }) {
    this.organizationIds = organizationIds;
    this.clientId = clientId;
    this.deepLinkingSettings = deepLinkingSettings;
    this.scope = scope;
    this.audience = audience;
    this.sessionId = sessionId;

    validateEntity(
      Joi.object({
        organizationIds: Joi.array().items(Joi.number()).required(),
        clientId: Joi.string().required(),
        deepLinkingSettings: Joi.object().required(),
        scope: Joi.string().required(),
        audience: Joi.string().required(),
        sessionId: Joi.string().required(),
      }),
      this,
    );
  }

  get encodedForSetCookieHeader() {
    return stringifySetCookie({
      ...COOKIE_CONFIG,
      value: this.encoded,
    });
  }

  get encoded() {
    return tokenService.encodeToken(
      {
        [CLAIMS.ORGANIZATION_IDS]: this.organizationIds,
        client_id: this.clientId,
        [LTI_CLAIMS.DL_DEEP_LINKING_SETTINGS]: this.deepLinkingSettings,
        scope: this.scope,
        aud: this.audience,
        sid: this.sessionId,
      },
      config.authentication.secret,
      config.lti.deepLinkingAccessTokenLifespan,
    );
  }

  /**
   * @param {string} accessToken
   * @param {object} options
   * @param {string=} options.expectedAudience
   */
  static decode(accessToken, { expectedAudience } = {}) {
    const decoded = tokenService.getDecodedToken(accessToken, config.authentication.secret, { expectedAudience });
    if (!decoded) throw new InvalidInputDataError();

    return new LtiDeepLinkingAccessToken({
      organizationIds: decoded[CLAIMS.ORGANIZATION_IDS],
      clientId: decoded.client_id,
      deepLinkingSettings: decoded[LTI_CLAIMS.DL_DEEP_LINKING_SETTINGS],
      scope: decoded.scope,
      audience: decoded.aud,
      sessionId: decoded.sid,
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
