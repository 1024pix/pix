import { expect } from 'chai';

import { AlgorithmEngineVersion } from '../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { types } from '../../../../../src/organizational-entities/domain/models/Organization.js';
import { CERTIFICATION_CENTER_TYPES } from '../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { buildLearningContent as learningContentBuilder } from '../../../../tooling/learning-content-builder/index.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Certification | Enrolment | Acceptance | Routes | session-route', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('GET /sessions/{id}/certification-candidates', function () {
    let sessionId;
    let userId;
    let certificationCenterId;

    beforeEach(function () {
      ({ id: sessionId, certificationCenterId } = databaseBuilder.factory.buildSession());

      return databaseBuilder.commit();
    });

    context('when user has no access to session resources', function () {
      beforeEach(function () {
        userId = databaseBuilder.factory.buildUser().id;
        return databaseBuilder.commit();
      });

      it('should return 404 HTTP status code (to keep opacity on whether forbidden or not found)', async function () {
        // when
        const response = await server.inject({
          method: 'GET',
          url: `/api/sessions/${sessionId}/certification-candidates`,
          payload: {},
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        });

        // then
        expect(response.statusCode).to.equal(404);
      });
    });

    context('when user has access to session resources', function () {
      let expectedCertificationCandidateAAttributes;
      let expectedCertificationCandidateBAttributes;

      beforeEach(function () {
        const certificationCandidateA = domainBuilder.certification.enrolment
          .candidateBuilder()
          .withIdentity({
            lastName: 'A',
          })
          .asReconciled()
          .withParameters({
            sessionId,
          })
          .insertToDB({ databaseBuilder });

        const certificationCandidateB = domainBuilder.certification.enrolment
          .candidateBuilder()
          .withIdentity({
            lastName: 'B',
          })
          .asReconciled()
          .withParameters({
            sessionId,
          })
          .insertToDB({ databaseBuilder });
        databaseBuilder.factory.buildCertificationCandidate();
        databaseBuilder.factory.buildCertificationCandidate();
        databaseBuilder.factory.buildCertificationCandidate();
        databaseBuilder.factory.buildCertificationCandidate();
        databaseBuilder.factory.buildCertificationCandidate();
        expectedCertificationCandidateAAttributes = {
          'first-name': certificationCandidateA.firstName,
          'last-name': certificationCandidateA.lastName,
          'billing-mode': null,
          'prepayment-code': null,
          birthdate: certificationCandidateA.birthdate,
          'birth-city': certificationCandidateA.birthCity,
          'birth-province-code': certificationCandidateA.birthProvinceCode,
          'birth-country': certificationCandidateA.birthCountry,
          'result-recipient-email': certificationCandidateA.resultRecipientEmail,
          'external-id': certificationCandidateA.externalId,
          'extra-time-percentage': certificationCandidateA.extraTimePercentage,
          'is-linked': true,
          'organization-learner-id': null,
          sex: certificationCandidateA.sex,
          'birth-insee-code': certificationCandidateA.birthINSEECode,
          'birth-postal-code': certificationCandidateA.birthPostalCode,
          'has-seen-certification-instructions': false,
          'accessibility-adjustment-needed': false,
          'has-started-test': false,
          'can-be-updated': false,
          'can-be-deleted': false,
          subscription: certificationCandidateA.subscription,
        };
        expectedCertificationCandidateBAttributes = {
          'first-name': certificationCandidateB.firstName,
          'last-name': certificationCandidateB.lastName,
          'billing-mode': null,
          'prepayment-code': null,
          birthdate: certificationCandidateB.birthdate,
          'birth-city': certificationCandidateB.birthCity,
          'birth-province-code': certificationCandidateB.birthProvinceCode,
          'birth-country': certificationCandidateB.birthCountry,
          'result-recipient-email': certificationCandidateB.resultRecipientEmail,
          'external-id': certificationCandidateB.externalId,
          'extra-time-percentage': certificationCandidateB.extraTimePercentage,
          'is-linked': true,
          'organization-learner-id': null,
          sex: certificationCandidateB.sex,
          'birth-insee-code': certificationCandidateB.birthINSEECode,
          'birth-postal-code': certificationCandidateB.birthPostalCode,
          'has-seen-certification-instructions': false,
          'accessibility-adjustment-needed': false,
          'has-started-test': false,
          'can-be-updated': false,
          'can-be-deleted': false,
          subscription: certificationCandidateB.subscription,
        };
        userId = databaseBuilder.factory.buildUser().id;
        databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });

        return databaseBuilder.commit();
      });

      it('should return 200 HTTP status code', async function () {
        // when
        const response = await server.inject({
          method: 'GET',
          url: `/api/sessions/${sessionId}/certification-candidates`,
          payload: {},
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        });

        // then
        expect(response.statusCode).to.equal(200);
      });

      it('should return the expected data', async function () {
        // when
        const response = await server.inject({
          method: 'GET',
          url: `/api/sessions/${sessionId}/certification-candidates`,
          payload: {},
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
        });

        // then
        expect(response.result.data[0].attributes).to.deep.equal(expectedCertificationCandidateAAttributes);
        expect(response.result.data[1].attributes).to.deep.equal(expectedCertificationCandidateBAttributes);
      });
    });
  });

  describe('DELETE /sessions/{sessionId}', function () {
    it('should respond with 204', async function () {
      // given
      const server = await getServer();
      const userId = databaseBuilder.factory.buildUser().id;

      const { id: certificationCenterId, name: certificationCenter } =
        databaseBuilder.factory.buildCertificationCenter();

      const sessionId = databaseBuilder.factory.buildSession({
        certificationCenterId,
        certificationCenter,
      }).id;
      databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });

      await databaseBuilder.commit();
      const options = {
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
        method: 'DELETE',
        url: `/api/sessions/${sessionId}`,
      };

      // when
      const response = await server.inject(options);

      // then

      const session = await knex('sessions').where({ id: sessionId }).first();

      expect(response.statusCode).to.equal(204);
      expect(session).to.be.undefined;
    });
  });

  describe('POST /api/sessions/{sessionId}/candidate-participation', function () {
    let options, learningContent;
    const firstName = 'Marie';
    const lastName = 'Antoinette';
    const birthdate = '2004-12-25';

    beforeEach(async function () {
      learningContent = [
        {
          id: 'recArea0',
          competences: [
            {
              id: 'recCompetence0',
              tubes: [
                {
                  id: 'recTube0_0',
                  skills: [
                    {
                      id: 'recSkill0_0',
                      nom: '@recSkill0_0',
                      challenges: [{ id: 'recChallenge0_0_0' }],
                      level: 0,
                    },
                  ],
                },
              ],
            },
            {
              id: 'recCompetence1',
              tubes: [
                {
                  id: 'recTube1_0',
                  skills: [
                    {
                      id: 'recSkill1_0',
                      nom: '@recSkill1_0',
                      challenges: [{ id: 'recChallenge1_0_0' }],
                      level: 0,
                    },
                  ],
                },
              ],
            },
            {
              id: 'recCompetence2',
              tubes: [
                {
                  id: 'recTube2_0',
                  skills: [
                    {
                      id: 'recSkill2_0',
                      nom: '@recSkill2_0',
                      challenges: [{ id: 'recChallenge2_0_0' }],
                      level: 0,
                    },
                    {
                      id: 'recSkill2_1',
                      nom: '@recSkill2_1',
                      challenges: [{ id: 'recChallenge2_1_0' }],
                      level: 1,
                    },
                    {
                      id: 'recSkill2_2',
                      nom: '@recSkill2_2',
                      challenges: [{ id: 'recChallenge2_2_0' }],
                      level: 2,
                    },
                  ],
                },
              ],
            },
            {
              id: 'recCompetence3',
              tubes: [
                {
                  id: 'recTube3_0',
                  skills: [
                    {
                      id: 'recSkill3_0',
                      nom: '@recSkill3_0',
                      challenges: [{ id: 'recChallenge3_0_0' }],
                      level: 0,
                    },
                    {
                      id: 'recSkill3_1',
                      nom: '@recSkill3_1',
                      challenges: [{ id: 'recChallenge3_1_0' }],
                      level: 1,
                    },
                    {
                      id: 'recSkill3_2',
                      nom: '@recSkill3_2',
                      challenges: [{ id: 'recChallenge3_2_0' }],
                      level: 2,
                    },
                  ],
                },
              ],
            },
            {
              id: 'recCompetence4',
              tubes: [
                {
                  id: 'recTube4_0',
                  skills: [
                    {
                      id: 'recSkill4_0',
                      nom: '@recSkill4_0',
                      challenges: [{ id: 'recChallenge4_0_0' }],
                      level: 0,
                    },
                    {
                      id: 'recSkill4_1',
                      nom: '@recSkill4_1',
                      challenges: [{ id: 'recChallenge4_1_0' }],
                      level: 1,
                    },
                    {
                      id: 'recSkill4_2',
                      nom: '@recSkill4_2',
                      challenges: [{ id: 'recChallenge4_2_0' }],
                      level: 2,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ];
      const learningContentObjects = learningContentBuilder.fromAreas(learningContent);
      databaseBuilder.factory.learningContent.build(learningContentObjects);
      await databaseBuilder.commit();
    });

    context('not SCO / isManagingStudents', function () {
      let sessionId, userId;

      beforeEach(async function () {
        userId = databaseBuilder.factory.buildUser({
          lang: 'fr',
        }).id;
        const certificationCenterId = databaseBuilder.factory.buildCertificationCenter({
          type: CERTIFICATION_CENTER_TYPES.SUP,
        }).id;
        sessionId = databaseBuilder.factory.buildSession({
          finalizedAt: null,
          version: AlgorithmEngineVersion.V3,
          certificationCenterId,
        }).id;
        databaseBuilder.factory.buildCorrectAnswersAndKnowledgeElementsForLearningContent.fromAreas({
          learningContent,
          userId,
          earnedPix: 48,
        });

        options = {
          method: 'POST',
          url: `/api/sessions/${sessionId}/candidate-participation`,
          payload: {
            data: {
              type: 'certification-candidates',
              attributes: {
                'first-name': firstName,
                'last-name': lastName,
                birthdate,
              },
            },
          },
          headers: {
            ...generateAuthenticatedUserRequestHeaders({ userId }),
            origin: 'https://app.pix.fr',
          },
        };

        return databaseBuilder.commit();
      });

      it('should return a 201 status and the linked candidate when linking has been done', async function () {
        // given
        const certificationCandidateId = databaseBuilder.factory.buildCertificationCandidate({
          firstName,
          lastName,
          birthdate,
          sessionId,
          userId: null,
          organizationLearnerId: null,
          hasSeenCertificationInstructions: false,
        }).id;
        await databaseBuilder.commit();

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(201);
        expect(response.result.data).to.deep.equal({
          type: 'certification-candidates',
          id: certificationCandidateId.toString(),
          attributes: {
            'first-name': 'Marie',
            'last-name': 'Antoinette',
            birthdate: '2004-12-25',
            subscription: 'CORE',
            'double-certification-eligibility': false,
            'session-id': sessionId,
            'has-seen-certification-instructions': false,
            'has-started-test': false,
          },
        });
      });

      it('should return a 200 status and the linked candidate when linking was already done', async function () {
        // given
        const certificationCandidateId = databaseBuilder.factory.buildCertificationCandidate({
          firstName,
          lastName,
          birthdate,
          sessionId,
          userId,
          organizationLearnerId: null,
          hasSeenCertificationInstructions: false,
        }).id;
        await databaseBuilder.commit();

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(201);
        expect(response.result.data).to.deep.equal({
          type: 'certification-candidates',
          id: certificationCandidateId.toString(),
          attributes: {
            'first-name': 'Marie',
            'last-name': 'Antoinette',
            birthdate: '2004-12-25',
            subscription: 'CORE',
            'double-certification-eligibility': false,
            'session-id': sessionId,
            'has-seen-certification-instructions': false,
            'has-started-test': false,
          },
        });
      });
    });

    context('SCO / isManagingStudents', function () {
      let sessionId, userId, organizationLearnerId;

      beforeEach(function () {
        userId = databaseBuilder.factory.buildUser({
          lang: 'fr',
        }).id;
        const certificationCenterId = databaseBuilder.factory.buildCertificationCenter({
          type: CERTIFICATION_CENTER_TYPES.SCO,
          externalId: 'ABC123',
        }).id;
        const organizationId = databaseBuilder.factory.buildOrganization({
          externalId: 'ABC123',
          type: types.SCO,
          isManagingStudents: true,
        }).id;
        organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
          firstName,
          lastName,
          birthdate,
          userId,
          organizationId,
        }).id;
        sessionId = databaseBuilder.factory.buildSession({
          finalizedAt: null,
          version: AlgorithmEngineVersion.V3,
          certificationCenterId,
        }).id;
        databaseBuilder.factory.buildCorrectAnswersAndKnowledgeElementsForLearningContent.fromAreas({
          learningContent,
          userId,
          earnedPix: 48,
        });

        options = {
          method: 'POST',
          url: `/api/sessions/${sessionId}/candidate-participation`,
          payload: {
            data: {
              type: 'certification-candidates',
              attributes: {
                'first-name': firstName,
                'last-name': lastName,
                birthdate,
              },
            },
          },
          headers: {
            ...generateAuthenticatedUserRequestHeaders({ userId }),
            origin: 'https://app.pix.org',
          },
        };

        return databaseBuilder.commit();
      });

      it('should return a 201 status and the linked candidate when linking has been done', async function () {
        // given
        const certificationCandidateId = databaseBuilder.factory.buildCertificationCandidate({
          firstName,
          lastName,
          birthdate,
          sessionId,
          userId: null,
          organizationLearnerId,
          hasSeenCertificationInstructions: false,
        }).id;
        await databaseBuilder.commit();

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(201);
        expect(response.result.data).to.deep.equal({
          type: 'certification-candidates',
          id: certificationCandidateId.toString(),
          attributes: {
            'first-name': 'Marie',
            'last-name': 'Antoinette',
            birthdate: '2004-12-25',
            subscription: 'CORE',
            'double-certification-eligibility': false,
            'session-id': sessionId,
            'has-seen-certification-instructions': false,
            'has-started-test': false,
          },
        });
      });

      it('should return a 200 status and the linked candidate when linking was already done', async function () {
        // given
        const certificationCandidateId = databaseBuilder.factory.buildCertificationCandidate({
          firstName,
          lastName,
          birthdate,
          sessionId,
          userId,
          organizationLearnerId,
          hasSeenCertificationInstructions: false,
        }).id;
        await databaseBuilder.commit();

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(201);
        expect(response.result.data).to.deep.equal({
          type: 'certification-candidates',
          id: certificationCandidateId.toString(),
          attributes: {
            'first-name': 'Marie',
            'last-name': 'Antoinette',
            birthdate: '2004-12-25',
            subscription: 'CORE',
            'double-certification-eligibility': false,
            'session-id': sessionId,
            'has-seen-certification-instructions': false,
            'has-started-test': false,
          },
        });
      });
    });
  });
});
