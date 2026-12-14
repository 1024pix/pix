import { expect } from 'chai';
import nock from 'nock';

import { LTI_SCOPES } from '../../../../../src/lti/domain/constants.js';
import {
  InvalidLtiPlatformRegistrationError,
  LtiCampaignNotFoundError,
  LtiLineItemsInitializationError,
} from '../../../../../src/lti/domain/errors.js';
import { LtiCampaignParticipation } from '../../../../../src/lti/domain/models/LtiCampaignParticipation.js';
import { usecases } from '../../../../../src/lti/domain/usecases/index.js';
import { PIX_ORIGIN } from '../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Integration | LTI | Domain | Usecases | startLtiCampaign', function () {
  const platformUserSub = '1268731';
  const lineitemsUrl = 'https://moodle.example.net/mod/lti/services.php/2/lineitems?type_id=2';
  const resourceLinkId = 'resource-link-id';

  let registration;
  let campaignId;
  let campaignParticipationId;

  beforeEach(async function () {
    const { id: platformId } = databaseBuilder.factory.buildLtiPlatform();
    registration = domainBuilder.lti.buildLtiPlatformRegistrationWithPlatformConfig(
      databaseBuilder.factory.buildLtiPlatformRegistration({ platformId }),
    );

    const organizationId = databaseBuilder.factory.buildOrganization().id;
    const targetProfileId = databaseBuilder.factory.buildTargetProfile().id;
    campaignId = databaseBuilder.factory.buildCampaign({
      code: 'ABCD12345',
      name: 'Campagne',
      type: 'ASSESSMENT',
      organizationId,
      targetProfileId,
    }).id;

    databaseBuilder.factory.learningContent.buildFramework({ id: 'recFramework1', name: PIX_ORIGIN });
    databaseBuilder.factory.learningContent.buildArea({
      id: 'recArea1',
      code: '1',
      frameworkId: 'recFramework1',
      competenceIds: ['recCompetence1'],
    });
    databaseBuilder.factory.learningContent.buildCompetence({
      id: 'recCompetence1',
      index: '1.1',
      name_i18n: { fr: 'Mener une recherche', en: 'Search' },
      origin: PIX_ORIGIN,
      areaId: 'recArea1',
    });
    databaseBuilder.factory.learningContent.buildThematic({
      id: 'recThematic1',
      competenceId: 'recCompetence1',
      tubeIds: ['recTube1'],
    });
    databaseBuilder.factory.learningContent.buildTube({
      id: 'recTube1',
      competenceId: 'recCompetence1',
      thematicId: 'recThematic1',
    });
    databaseBuilder.factory.learningContent.buildSkill({
      id: 'recSkill1',
      status: 'actif',
      level: 3,
      tubeId: 'recTube1',
    });
    databaseBuilder.factory.buildCampaignSkill({ campaignId, skillId: 'recSkill1' });

    campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
      campaignId,
    }).id;

    await databaseBuilder.commit();
  });

  function findLtiCampaignParticipations() {
    return knex
      .select('clientId', 'platformUserSub', 'campaignParticipationId', 'assignmentAndGradeService', 'resourceLink')
      .from('lti_campaign_participations');
  }

  function mockPlatformOpenIdConfig() {
    const { origin, pathname } = new URL(registration.platformOpenIdConfigUrl);
    return nock(origin).get(pathname).reply(200, registration.platformOpenIdConfig);
  }

  function mockAccessTokenRequest({
    status = 200,
    body = { token_type: 'Bearer', access_token: 'platform-access-token', expires_in: 3600 },
  } = {}) {
    const { origin, pathname } = new URL(registration.platformOpenIdConfig.token_endpoint);
    return nock(origin)
      .post(pathname, ({ scope }) => scope === LTI_SCOPES.AGS_LINEITEM)
      .reply(status, body);
  }

  function mockLineItemsListing({ status = 200, existingLineItems = [] } = {}) {
    const { origin, pathname, searchParams } = new URL(lineitemsUrl);
    return nock(origin, {
      reqheaders: { authorization: 'Bearer platform-access-token' },
    })
      .get(pathname)
      .query({
        type_id: searchParams.get('type_id'),
        resource_link_id: resourceLinkId,
        tag: `pix-campaign-${campaignId}`,
        limit: '1000',
      })
      .reply(status, existingLineItems);
  }

  // A POST with any other body gets no match and fails: use `scope.isDone()` to check the creation was requested.
  function mockLineItemCreation(lineItem) {
    const { origin, pathname, searchParams } = new URL(lineitemsUrl);
    return nock(origin, {
      reqheaders: {
        authorization: 'Bearer platform-access-token',
        'content-type': 'application/vnd.ims.lis.v2.lineitem+json',
      },
    })
      .post(pathname, lineItem)
      .query({ type_id: searchParams.get('type_id') })
      .reply(201, {});
  }

  it('initializes the line items of the campaign on the platform and saves the participation', async function () {
    // given
    mockPlatformOpenIdConfig();
    mockAccessTokenRequest();
    mockLineItemsListing();
    const competenceLineItemCreation = mockLineItemCreation({
      label: 'ABCD12345 : 1.1 Mener une recherche',
      resourceId: `pix:campaign:${campaignId}:competence:recCompetence1`,
      scoreMaximum: 3,
      tag: `pix-campaign-${campaignId}`,
      resourceLinkId,
    });
    const masteryRateLineItemCreation = mockLineItemCreation({
      label: 'ABCD12345 : Taux de réussite',
      resourceId: `pix:campaign:${campaignId}:mastery-rate`,
      scoreMaximum: 100,
      tag: `pix-campaign-${campaignId}`,
      resourceLinkId,
    });

    const ltiCampaignParticipation = new LtiCampaignParticipation({
      clientId: registration.clientId,
      platformUserSub,
      campaignId,
      campaignParticipationId,
      assignmentAndGradeService: {
        scope: [
          'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
          'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
          'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
          'https://purl.imsglobal.org/spec/lti-ags/scope/score',
        ],
        lineitems: lineitemsUrl,
      },
      resourceLink: {
        title: "Campagne d'évaluation SCO",
        description: 'Pix (Niv1 ~ 5)',
        id: resourceLinkId,
      },
    });

    // when
    await usecases.startLtiCampaign({ ltiCampaignParticipation });

    // then
    expect(await findLtiCampaignParticipations()).to.deep.equal([
      {
        clientId: registration.clientId,
        platformUserSub,
        campaignParticipationId,
        assignmentAndGradeService: {
          scope: [
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/score',
          ],
          lineitems: lineitemsUrl,
        },
        resourceLink: {
          title: "Campagne d'évaluation SCO",
          description: 'Pix (Niv1 ~ 5)',
          id: resourceLinkId,
        },
      },
    ]);

    expect(competenceLineItemCreation.isDone()).to.be.true;
    expect(masteryRateLineItemCreation.isDone()).to.be.true;
  });

  context('when clientId is unknown', function () {
    it('throws an InvalidLtiPlatformRegistrationError', async function () {
      // given
      const ltiCampaignParticipation = new LtiCampaignParticipation({
        clientId: 'unknownClientId',
        platformUserSub,
        campaignId,
        campaignParticipationId,
        assignmentAndGradeService: {
          scope: [
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/score',
          ],
          lineitems: lineitemsUrl,
        },
        resourceLink: {
          title: "Campagne d'évaluation SCO",
          description: 'Pix (Niv1 ~ 5)',
          id: resourceLinkId,
        },
      });

      // when
      const error = await catchErr(usecases.startLtiCampaign)({ ltiCampaignParticipation });

      // then
      expect(error).to.be.instanceOf(InvalidLtiPlatformRegistrationError);
      expect(await findLtiCampaignParticipations()).to.be.empty;
    });
  });

  context('when the campaign does not exist', function () {
    it('throws a LtiCampaignNotFoundError without requesting the platform', async function () {
      // given
      const ltiCampaignParticipation = new LtiCampaignParticipation({
        clientId: registration.clientId,
        platformUserSub,
        campaignId: campaignId + 1,
        campaignParticipationId,
        assignmentAndGradeService: {
          scope: [
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/score',
          ],
          lineitems: lineitemsUrl,
        },
        resourceLink: {
          title: "Campagne d'évaluation SCO",
          description: 'Pix (Niv1 ~ 5)',
          id: resourceLinkId,
        },
      });

      // when
      const error = await catchErr(usecases.startLtiCampaign)({ ltiCampaignParticipation });

      // then
      expect(error).to.be.instanceOf(LtiCampaignNotFoundError);
      expect(await findLtiCampaignParticipations()).to.be.empty;
    });
  });

  context('when the platform does not deliver an access token', function () {
    it('throws a LtiLineItemsInitializationError without initializing the line items nor saving the participation', async function () {
      // given
      mockPlatformOpenIdConfig();
      mockAccessTokenRequest({ status: 401, body: 'invalid client' });

      const ltiCampaignParticipation = new LtiCampaignParticipation({
        clientId: registration.clientId,
        platformUserSub,
        campaignId,
        campaignParticipationId,
        assignmentAndGradeService: {
          scope: [
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/score',
          ],
          lineitems: lineitemsUrl,
        },
        resourceLink: {
          title: "Campagne d'évaluation SCO",
          description: 'Pix (Niv1 ~ 5)',
          id: resourceLinkId,
        },
      });

      // when
      const error = await catchErr(usecases.startLtiCampaign)({ ltiCampaignParticipation });

      // then
      expect(error).to.be.instanceOf(LtiLineItemsInitializationError);
    });
  });

  context('when line items cannot be initialized', function () {
    it('throws a LtiLineItemsInitializationError without saving the participation', async function () {
      // given
      mockPlatformOpenIdConfig();
      mockAccessTokenRequest();
      mockLineItemsListing({ status: 500 });

      const ltiCampaignParticipation = new LtiCampaignParticipation({
        clientId: registration.clientId,
        platformUserSub,
        campaignId,
        campaignParticipationId,
        assignmentAndGradeService: {
          scope: [
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/score',
          ],
          lineitems: lineitemsUrl,
        },
        resourceLink: {
          title: "Campagne d'évaluation SCO",
          description: 'Pix (Niv1 ~ 5)',
          id: resourceLinkId,
        },
      });

      // when
      const error = await catchErr(usecases.startLtiCampaign)({ ltiCampaignParticipation });

      // then
      expect(error).to.be.instanceOf(LtiLineItemsInitializationError);
    });
  });
});
