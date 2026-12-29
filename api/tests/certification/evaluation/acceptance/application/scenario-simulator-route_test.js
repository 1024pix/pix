import { expect } from 'chai';

import * as simulatorCalibrationRepository from '../../../../../src/certification/evaluation/infrastructure/repositories/simulator-calibration-repository.js';
import { SCOPES } from '../../../../../src/certification/shared/domain/models/Scopes.js';
import { PIX_ADMIN } from '../../../../../src/shared/constants.js';
import { databaseBuilder } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';
import { parseNDJSON } from '../../../../tooling/test-utils/json.js';

const {
  ROLES: { SUPER_ADMIN },
} = PIX_ADMIN;

describe('Acceptance | Controller | scenario-simulator-controller', function () {
  let server;
  let adminAuthorizationHeaders;
  let validPayload;

  beforeEach(async function () {
    simulatorCalibrationRepository.clearCache();
    const { id: adminId } = databaseBuilder.factory.buildUser.withRole({
      role: SUPER_ADMIN,
    });

    const version = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({
        scope: SCOPES.CORE,
        tubeIds: ['tubeA'],
        challengesConfiguration: {
          maximumAssessmentLength: 2,
          challengesBetweenSameCompetence: 2,
          limitToOneQuestionPerTube: false,
          enablePassageByAllCompetences: false,
          variationPercent: 0.5,
          defaultCandidateCapacity: -3,
          defaultProbabilityToPickChallenge: 51,
        },
      })
      .insertToDB({ databaseBuilder });

    adminAuthorizationHeaders = generateAuthenticatedUserRequestHeaders({ userId: adminId });

    validPayload = {
      capacity: 4.5,
      locale: 'fr-fr',
      versionId: version.id,
    };

    const learningContent = {
      competences: [
        {
          id: 'rec1',
          name_i18n: {
            fr: 'comp1Fr',
            en: 'comp1En',
          },
          index: '1.1',
          color: 'rec1Color',
          skillIds: ['skill1', 'skill2'],
        },
        {
          id: 'rec2',
          name_i18n: {
            fr: 'comp2Fr',
            en: 'comp2En',
          },
          index: '2.1',
          color: 'rec2Color',
          skillIds: ['skill3', 'skill4', 'skill5'],
        },
      ],
      tubes: [
        { id: 'recTube1', competenceId: 'rec1' },
        { id: 'recTube2', competenceId: 'rec2' },
      ],
      skills: [
        // tube 1
        { id: 'skill1', status: 'actif', tubeId: 'recTube1', competenceId: 'rec1', level: 1, pixValue: 1 },
        { id: 'skill2', status: 'actif', tubeId: 'recTube1', competenceId: 'rec1', level: 3, pixValue: 10 },
        // tube 2
        { id: 'skill3', status: 'actif', tubeId: 'recTube2', competenceId: 'rec2', level: 2, pixValue: 100 },
        { id: 'skill4', status: 'actif', tubeId: 'recTube2', competenceId: 'rec2', level: 3, pixValue: 1000 },
        { id: 'skill5', status: 'actif', tubeId: 'recTube2', competenceId: 'rec2', level: 5, pixValue: 10000 },
        { id: 'skill6', status: 'périmé', tubeId: 'recTube2', competenceId: 'rec2', level: 6, pixValue: 100000 },
      ],
      challenges: [
        {
          id: 'challenge1',
          skillId: 'skill1',
          status: 'validé',
          alpha: 0.16,
          delta: -2,
          locales: ['fr-fr'],
          successProbabilityThreshold: 0.3,
          accessibility1: 'RAS',
          accessibility2: 'KO',
        },
        {
          id: 'challenge2',
          skillId: 'skill2',
          status: 'validé',
          alpha: 3,
          delta: 6,
          locales: ['fr-fr'],
          successProbabilityThreshold: 0.4,
          accessibility1: 'KO',
          accessibility2: 'RAS',
        },
        {
          id: 'challenge3',
          skillId: 'skill3',
          status: 'validé',
          alpha: 1.587,
          delta: 8.5,
          locales: ['fr-fr'],
          successProbabilityThreshold: 0.5,
          accessibility1: 'RAS',
          accessibility2: 'OK',
        },
        {
          id: 'challenge4',
          skillId: 'skill4',
          status: 'validé',
          alpha: 2.86789,
          delta: 0.145,
          locales: ['fr-fr'],
          successProbabilityThreshold: 0.6,
          accessibility1: 'OK',
          accessibility2: 'OK',
        },
        {
          id: 'challenge5',
          skillId: 'skill5',
          status: 'validé',
          alpha: 3,
          delta: 1,
          locales: ['fr-fr'],
          successProbabilityThreshold: 0.7,
          accessibility1: 'RAS',
          accessibility2: 'RAS',
        },
        {
          id: 'challenge6',
          skillId: 'skill5',
          status: 'validé',
          alpha: 1.7,
          delta: -1,
          locales: ['fr-fr'],
          successProbabilityThreshold: 0.8,
          accessibility1: 'OK',
          accessibility2: 'RAS',
        },
      ],
    };

    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge1',
      versionId: version.id,
    });

    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge2',
      versionId: version.id,
    });

    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge3',
      versionId: version.id,
    });

    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge4',
      versionId: version.id,
    });

    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge5',
      versionId: version.id,
    });

    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge6',
      versionId: version.id,
    });

    databaseBuilder.factory.learningContent.build(learningContent);
    await databaseBuilder.commit();

    server = await getServer();
  });

  describe('#simulateFlashAssessmentScenario', function () {
    let options;

    beforeEach(async function () {
      options = {
        method: 'POST',
        url: `/api/scenario-simulator`,
        payload: {},
        headers: {},
      };
    });

    it('should return a report with the same number of simulation scenario reports as the number of challenges in the configuration', async function () {
      // given
      options.headers = adminAuthorizationHeaders;
      options.payload = validPayload;

      // when
      const response = await server.inject(options);

      // then
      expect(response).to.have.property('statusCode', 200);
      const parsedResponse = parseNDJSON(response.result);
      expect(parsedResponse[0].simulationReport).to.have.lengthOf(2);
      expect(parsedResponse[0].simulationReport[0].challengeId).to.exist;
      expect(parsedResponse[0].simulationReport[0].skillId).to.exist;
      expect(parsedResponse[0].simulationReport[0].competenceId).to.exist;
      expect(parsedResponse[0].simulationReport[0].capacity).to.exist;
      expect(parsedResponse[0].simulationReport[0].difficulty).to.exist;
      expect(parsedResponse[0].simulationReport[0].discriminant).to.exist;
      expect(parsedResponse[0].simulationReport[0].reward).to.exist;
      expect(parsedResponse[0].simulationReport[0].errorRate).to.exist;
      expect(parsedResponse[0].simulationReport[0].answerStatus).to.exist;
      expect(parsedResponse[0].simulationReport[0].numberOfAvailableChallenges).to.exist;
    });

    describe('when the stopAtChallenge parameter is given', function () {
      it('should return a report that contains the targeted number of challenges', async function () {
        // given
        options.headers = adminAuthorizationHeaders;
        options.payload = {
          ...validPayload,
          stopAtChallenge: 1,
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 200);
        const parsedResponse = parseNDJSON(response.result);
        expect(parsedResponse[0].simulationReport).to.have.lengthOf(1);
      });
    });

    describe('when an algorithm configuration is given', function () {
      it('should apply it over the version configuration', async function () {
        // given
        options.headers = adminAuthorizationHeaders;
        options.payload = {
          ...validPayload,
          challengesConfiguration: { maximumAssessmentLength: 1 },
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 200);
        const parsedResponse = parseNDJSON(response.result);
        expect(parsedResponse[0].simulationReport).to.have.lengthOf(1);
      });

      it('should reject an invalid setting', async function () {
        // given
        options.headers = adminAuthorizationHeaders;
        options.payload = {
          ...validPayload,
          challengesConfiguration: { variationPercent: 5 },
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 400);
        expect(response.result.errors[0].detail).to.have.string(
          '"challengesConfiguration.variationPercent" must be less than or equal to 1',
        );
      });
    });

    describe('when a first passation index is given', function () {
      it('should replay the same passations for the same request', async function () {
        // given
        options.headers = adminAuthorizationHeaders;
        options.payload = { ...validPayload, numberOfIterations: 2, firstPassationIndex: 7 };

        // when
        const firstResponse = await server.inject(options);
        const secondResponse = await server.inject(options);

        // then
        expect(firstResponse).to.have.property('statusCode', 200);
        const firstPassations = parseNDJSON(firstResponse.result);
        expect(firstPassations.map(({ passationIndex }) => passationIndex)).to.deep.equal([7, 8]);
        expect(firstPassations[0].seed).to.be.a('number');
        expect(parseNDJSON(secondResponse.result)).to.deep.equal(firstPassations);
      });
    });

    describe('when the accessibilityAdjustmentNeeded parameter is given', function () {
      it('should return a report that contains the targeted number of challenges', async function () {
        // given
        options.headers = adminAuthorizationHeaders;
        options.payload = {
          ...validPayload,
          accessibilityAdjustmentNeeded: true,
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 200);
        const parsedResponse = parseNDJSON(response.result);
        expect(parsedResponse[0].simulationReport).to.have.lengthOf(2);
        expect(['challenge3', 'challenge4', 'challenge5', 'challenge6']).to.include(
          parsedResponse[0].simulationReport[0].challengeId,
        );
        expect(['challenge3', 'challenge4', 'challenge5', 'challenge6']).to.include(
          parsedResponse[0].simulationReport[1].challengeId,
        );
      });
    });

    describe('when the skillIds parameter is given', function () {
      it('should only pick challenges from the skill list at configured positions', async function () {
        // given
        const { id: adminId } = databaseBuilder.factory.buildUser.withRole({ role: SUPER_ADMIN });
        const version = domainBuilder.certification.configuration
          .versionBuilder()
          .withParameters({
            scope: SCOPES.CORE,
            tubeIds: ['tubeA'],
            challengesConfiguration: {
              maximumAssessmentLength: 2,
              challengesBetweenSameCompetence: 2,
              limitToOneQuestionPerTube: false,
              enablePassageByAllCompetences: false,
              variationPercent: 0.5,
              defaultCandidateCapacity: -3,
              defaultProbabilityToPickChallenge: 51,
              questionNumberToPickFromSkillList: [1],
            },
          })
          .insertToDB({ databaseBuilder });

        for (const challengeId of ['challenge1', 'challenge2', 'challenge3', 'challenge4', 'challenge5', 'challenge6']) {
          databaseBuilder.factory.buildCertificationFrameworksChallenge({
            challengeId,
            versionId: version.id,
          });
        }
        await databaseBuilder.commit();

        options.headers = generateAuthenticatedUserRequestHeaders({ userId: adminId });
        options.payload = {
          capacity: 4.5,
          locale: 'fr-fr',
          versionId: version.id,
          skillIds: ['skill1', 'skill2'],
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 200);
        const parsedResponse = parseNDJSON(response.result);
        expect(['challenge1', 'challenge2']).to.include(parsedResponse[0].simulationReport[0].challengeId);
      });
    });

    describe('when there is no connected user', function () {
      it('should return status code 401', async function () {
        // given
        options.headers = {};

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 401);
      });
    });

    describe('when connected user does not have role SUPER_ADMIN', function () {
      it('should return status code 403', async function () {
        // given
        const { id: userId } = databaseBuilder.factory.buildUser();
        options.headers = generateAuthenticatedUserRequestHeaders({ userId });
        await databaseBuilder.commit();
        options.payload = validPayload;

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 403);
      });
    });

    describe('when request payload is invalid', function () {
      it('should return status code 400', async function () {
        // given
        options.headers = adminAuthorizationHeaders;
        options.payload = {
          wrongField: [],
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response).to.have.property('statusCode', 400);
      });
    });
  });

  describe('#getChallengeBank', function () {
    function buildBankRequest({ versionId, headers }) {
      return {
        method: 'GET',
        url: `/api/scenario-simulator/versions/${versionId}/challenges?locale=fr-fr`,
        headers,
      };
    }

    it('should return the calibrated challenges of the version with skill, competence, tube and accessibility', async function () {
      // when
      const response = await server.inject(
        buildBankRequest({ versionId: validPayload.versionId, headers: adminAuthorizationHeaders }),
      );

      // then
      expect(response).to.have.property('statusCode', 200);
      expect(response.result.versionId).to.equal(validPayload.versionId);
      expect(response.result.locale).to.equal('fr-fr');
      expect(response.result.challenges.map(({ challengeId }) => challengeId)).to.deep.equal([
        'challenge1',
        'challenge2',
        'challenge3',
        'challenge4',
        'challenge5',
        'challenge6',
      ]);
      expect(response.result.challenges[0]).to.include({
        challengeId: 'challenge1',
        skillId: 'skill1',
        competenceId: 'rec1',
        tubeId: 'recTube1',
        isAccessible: false,
      });
      expect(response.result.challenges[0].difficulty).to.be.a('number');
      expect(response.result.challenges[0].discriminant).to.be.a('number');
      expect(response.result.challenges[3].isAccessible).to.be.true;
    });

    it('should return status code 404 when the version does not exist', async function () {
      // when
      const response = await server.inject(buildBankRequest({ versionId: 999999, headers: adminAuthorizationHeaders }));

      // then
      expect(response).to.have.property('statusCode', 404);
    });

    it('should return status code 403 when the connected user does not have role SUPER_ADMIN', async function () {
      // given
      const { id: userId } = databaseBuilder.factory.buildUser();
      await databaseBuilder.commit();

      // when
      const response = await server.inject(
        buildBankRequest({
          versionId: validPayload.versionId,
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 403);
    });
  });

  describe('#validateConfiguration', function () {
    function buildValidationRequest({ payload, headers = adminAuthorizationHeaders }) {
      return { method: 'POST', url: '/api/scenario-simulator/configuration-validation', payload, headers };
    }

    it('should return the configuration merged over the version configuration when it is valid', async function () {
      // when
      const response = await server.inject(
        buildValidationRequest({
          payload: { versionId: validPayload.versionId, challengesConfiguration: { maximumAssessmentLength: 1 } },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 200);
      expect(response.result.isValid).to.be.true;
      expect(response.result.challengesConfiguration).to.include({
        maximumAssessmentLength: 1,
        defaultProbabilityToPickChallenge: 51,
      });
    });

    it('should return the errors when the configuration is invalid', async function () {
      // when
      const response = await server.inject(
        buildValidationRequest({
          payload: { versionId: validPayload.versionId, challengesConfiguration: { variationPercent: 5 } },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 200);
      expect(response.result).to.deep.equal({
        isValid: false,
        errors: [{ attribute: 'variationPercent', message: '"variationPercent" must be less than or equal to 1' }],
      });
    });

    it('should return status code 400 when a setting is unknown', async function () {
      // when
      const response = await server.inject(
        buildValidationRequest({
          payload: { versionId: validPayload.versionId, challengesConfiguration: { unknownSetting: 1 } },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 400);
    });

    it('should return status code 404 when the version does not exist', async function () {
      // when
      const response = await server.inject(buildValidationRequest({ payload: { versionId: 999999 } }));

      // then
      expect(response).to.have.property('statusCode', 404);
    });

    it('should return status code 403 when the connected user does not have role SUPER_ADMIN', async function () {
      // given
      const { id: userId } = databaseBuilder.factory.buildUser();
      await databaseBuilder.commit();

      // when
      const response = await server.inject(
        buildValidationRequest({
          payload: { versionId: validPayload.versionId },
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 403);
    });
  });

  describe('#recalculateCapacities', function () {
    function buildRecalculationRequest({ payload, headers = adminAuthorizationHeaders }) {
      return { method: 'POST', url: '/api/scenario-simulator/capacity-recalculation', payload, headers };
    }

    it('should return the capacity and error rate after each answer of each passation', async function () {
      // when
      const response = await server.inject(
        buildRecalculationRequest({
          payload: {
            versionId: validPayload.versionId,
            passations: [
              {
                answers: [
                  { challengeId: 'challenge1', answerStatus: 'ok' },
                  { challengeId: 'challenge2', answerStatus: 'ko' },
                ],
              },
              { answers: [{ challengeId: 'challenge2', answerStatus: 'ok' }] },
            ],
          },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 200);
      const { passations } = response.result;
      expect(passations.map(({ steps }) => steps.map(({ challengeId }) => challengeId))).to.deep.equal([
        ['challenge1', 'challenge2'],
        ['challenge2'],
      ]);
      expect(passations[0].steps[0].capacity).to.be.a('number');
      expect(passations[0].steps[0].errorRate).to.be.a('number');
    });

    it('should return status code 422 when an answered challenge is not calibrated in the version', async function () {
      // when
      const response = await server.inject(
        buildRecalculationRequest({
          payload: {
            versionId: validPayload.versionId,
            passations: [{ answers: [{ challengeId: 'unknown', answerStatus: 'ok' }] }],
          },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 422);
    });

    it('should return status code 404 when the version does not exist', async function () {
      // when
      const response = await server.inject(
        buildRecalculationRequest({ payload: { versionId: 999999, passations: [{ answers: [] }] } }),
      );

      // then
      expect(response).to.have.property('statusCode', 404);
    });

    it('should return status code 400 when an answer status is neither ok nor ko', async function () {
      // when
      const response = await server.inject(
        buildRecalculationRequest({
          payload: {
            versionId: validPayload.versionId,
            passations: [{ answers: [{ challengeId: 'challenge1', answerStatus: 'aband' }] }],
          },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 400);
    });

    it('should return status code 403 when the connected user does not have role SUPER_ADMIN', async function () {
      // given
      const { id: userId } = databaseBuilder.factory.buildUser();
      await databaseBuilder.commit();

      // when
      const response = await server.inject(
        buildRecalculationRequest({
          payload: { versionId: validPayload.versionId, passations: [{ answers: [] }] },
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 403);
    });
  });

  describe('#replayEarlyStop', function () {
    const configuration = {
      earlyStopConsecutiveFailures: 3,
      earlyStopMinimumLength: 4,
      earlyStopCapacityThreshold: -3,
      earlyStopConfidence: 0.9,
    };
    const answers = ['ok', 'ko', 'ko', 'ko', 'ko'].map((answerStatus, index) => ({
      challengeId: `challenge${index + 1}`,
      answerStatus,
      estimatedCapacity: -5,
      errorRate: 0.5,
    }));

    function buildReplayRequest({ payload, headers = adminAuthorizationHeaders }) {
      return { method: 'POST', url: '/api/scenario-simulator/early-stop-replay', payload, headers };
    }

    it('should return the stop step of each passation for each configuration', async function () {
      // when
      const response = await server.inject(
        buildReplayRequest({
          payload: {
            configurations: [configuration, { ...configuration, earlyStopConsecutiveFailures: 6 }],
            maximumLength: 10,
            passations: [{ answers }],
          },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 200);
      expect(response.result).to.deep.equal({ passations: [{ stopSteps: [4, null] }] });
    });

    it('should return status code 400 when a configuration has no capacity threshold', async function () {
      // given
      const configurationWithoutThreshold = { ...configuration, earlyStopCapacityThreshold: undefined };

      // when
      const response = await server.inject(
        buildReplayRequest({
          payload: { configurations: [configurationWithoutThreshold], maximumLength: 10, passations: [{ answers }] },
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 400);
    });

    it('should return status code 403 when the connected user does not have role SUPER_ADMIN', async function () {
      // given
      const { id: userId } = databaseBuilder.factory.buildUser();
      await databaseBuilder.commit();

      // when
      const response = await server.inject(
        buildReplayRequest({
          payload: { configurations: [configuration], maximumLength: 10, passations: [{ answers }] },
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        }),
      );

      // then
      expect(response).to.have.property('statusCode', 403);
    });
  });
});
