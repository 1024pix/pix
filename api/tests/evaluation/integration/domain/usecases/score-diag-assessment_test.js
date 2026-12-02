import { expect } from 'chai';

import { evaluationUsecases } from '../../../../../src/evaluation/domain/usecases/index.js';
import { Assessment } from '../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { buildLearningContent as learningContentBuilder } from '../../../../tooling/learning-content-builder/index.js';

describe('Integration | Usecases | score diag assessment', function () {
  describe('#scoreDiagAssessment()', function () {
    it('should return a capacity of score diag assessment', async function () {
      // given

      const firstChallengeId = 'recFirstChallenge';
      const secondChallengeId = 'recSecondChallenge';
      const thirdChallengeId = 'recThirdChallenge';

      const learningContent = [
        {
          id: 'recArea1',
          title_i18n: {
            fr: 'area1_Title',
          },
          color: 'someColor',
          competences: [
            {
              id: 'competenceId',
              name_i18n: {
                fr: 'Mener une recherche et une veille d’information',
              },
              index: '1.1',
              tubes: [
                {
                  id: 'recTube0_0',
                  skills: [
                    {
                      id: 'skillId1',
                      nom: '@web2',
                      challenges: [{ id: firstChallengeId, langues: ['Francophone'] }],
                    },
                    {
                      id: 'skillId2',
                      nom: '@web3',
                      challenges: [{ id: secondChallengeId, langues: ['Francophone'] }],
                    },
                    {
                      id: 'skillId3',
                      nom: '@web1',
                      challenges: [{ id: thirdChallengeId, langues: ['Francophone'] }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ];

      const userId = 1234;
      const locale = 'fr';

      const learningContentObjects = learningContentBuilder.fromAreas(learningContent);
      databaseBuilder.factory.learningContent.build(learningContentObjects);

      databaseBuilder.factory.buildUser({ id: userId });
      const version = domainBuilder.certification.configuration
        .versionBuilder()
        .withParameters({
          challengesConfiguration: {
            maximumAssessmentLength: 3,
            challengesBetweenSameCompetence: 0,
            limitToOneQuestionPerTube: false,
            enablePassageByAllCompetences: false,
            variationPercent: 0.5,
            defaultCandidateCapacity: -3,
            defaultProbabilityToPickChallenge: 51,
            questionNumberToPickFromSkillList: [2],
          },
        })
        .insertToDB({ databaseBuilder });

      databaseBuilder.factory.buildCertificationFrameworksChallenge({
        challengeId: firstChallengeId,
        versionId: version.id,
      });

      databaseBuilder.factory.buildCertificationFrameworksChallenge({
        challengeId: secondChallengeId,
        versionId: version.id,
      });

      databaseBuilder.factory.buildCertificationFrameworksChallenge({
        challengeId: thirdChallengeId,
        versionId: version.id,
      });
      const targetProfileId = databaseBuilder.factory.buildTargetProfile().id;
      databaseBuilder.factory.buildTargetProfileVersion({ versionId: version.id, targetProfileId });
      const campaignDTO = databaseBuilder.factory.buildCampaign({ assessmentMethod: 'IRT', targetProfileId });
      const campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        userId,
        campaignId: campaignDTO.id,
      });
      const assessmentDTO = databaseBuilder.factory.buildAssessment({
        type: Assessment.types.CAMPAIGN,
        method: Assessment.methods.IRT,
        userId,
        campaignParticipationId: campaignParticipation.id,
        lastQuestionDate: new Date('2020-01-20'),
        state: 'started',
      });

      databaseBuilder.factory.buildAnswer({
        assessmentId: assessmentDTO.id,
        challengeId: firstChallengeId,
        result: 'ok',
      });
      databaseBuilder.factory.buildAnswer({
        assessmentId: assessmentDTO.id,
        challengeId: secondChallengeId,
        result: 'ok',
      });
      databaseBuilder.factory.buildAnswer({
        assessmentId: assessmentDTO.id,
        challengeId: thirdChallengeId,
        result: 'ok',
      });

      await databaseBuilder.commit();

      const campaign = domainBuilder.buildCampaign(campaignDTO);

      const assessment = domainBuilder.buildAssessment({
        ...assessmentDTO,
        campaign,
      });

      // when
      await evaluationUsecases.scoreDiagAssessment({
        assessment,
        locale,
      });

      // then
      const assessmentResult = await knex
        .select()
        .from('assessment-results')
        .where({ assessmentId: assessment.id })
        .first();
      expect(assessmentResult.capacity).to.equal(-0.375);
    });
  });
});
