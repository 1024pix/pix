import { expect } from 'chai';
import sinon from 'sinon';

import * as campaignParticipationsApi from '../../../../../../src/prescription/campaign-participation/application/api/campaign-participations-api.js';
import { CampaignParticipation } from '../../../../../../src/prescription/campaign-participation/application/api/read-models/CampaignParticipation.js';
import { CampaignParticipationResult } from '../../../../../../src/prescription/campaign-participation/application/api/read-models/CampaignParticipationResult.js';
import { usecases } from '../../../../../../src/prescription/campaign-participation/domain/usecases/index.js';

describe('Unit | API | Campaign Participations', function () {
  describe('#findByUserId', function () {
    it('should return campaign participations mapped to CampaignParticipation DTOs', async function () {
      // given
      const userId = 1;
      sinon.stub(usecases, 'findCampaignParticipationsByUserId').resolves([
        { id: 10, campaignId: 20, targetProfileId: 30 },
        { id: 11, campaignId: 21, targetProfileId: 31 },
      ]);

      // when
      const results = await campaignParticipationsApi.findByUserId({ userId });

      // then
      expect(usecases.findCampaignParticipationsByUserId).to.have.been.calledOnceWith({ userId });
      expect(results).to.deep.equal([
        new CampaignParticipation({ id: 10, campaignId: 20, targetProfileId: 30 }),
        new CampaignParticipation({ id: 11, campaignId: 21, targetProfileId: 31 }),
      ]);
    });

    it('should return an empty array when user has no participations', async function () {
      // given
      const userId = 1;
      sinon.stub(usecases, 'findCampaignParticipationsByUserId').resolves([]);

      // when
      const results = await campaignParticipationsApi.findByUserId({ userId });

      // then
      expect(results).to.deep.equal([]);
    });
  });

  describe('#getAssessmentCampaignParticipationResult', function () {
    it('should call usecase and return an CampaignParticipationResult read-model', async function () {
      // given
      const campaignParticipationId = 12;
      const locale = 'en';
      sinon.stub(usecases, 'getResultLevelsPerTubesAndCompetences').resolves({
        id: campaignParticipationId,
        masteryRate: 0.42,
        maxReachableLevel: 3,
        meanReachedLevel: 1.5,
        levelsPerCompetence: [
          { id: 'compA', index: '1.1', name: 'Competence A', description: 'desc A', maxLevel: 3, meanLevel: 1.5 },
        ],
        levelsPerTube: [
          {
            id: 'tubeA',
            competenceId: 'compA',
            competenceName: 'Competence A',
            title: 'Sujet A',
            description: 'desc sujet A',
            maxLevel: 4,
            meanLevel: 2,
          },
          {
            id: 'tubeB',
            competenceId: 'compA',
            competenceName: 'Competence A',
            title: 'Sujet B',
            description: 'desc sujet B',
            maxLevel: 2,
            meanLevel: 1,
          },
          {
            id: 'tubeOther',
            competenceId: 'compOther',
            title: 'Tube in other competence',
            maxLevel: 2,
            meanLevel: 1,
          },
        ],
      });

      // when
      const result = await campaignParticipationsApi.getAssessmentCampaignParticipationResult({
        campaignParticipationId,
        locale,
      });

      // then
      expect(usecases.getResultLevelsPerTubesAndCompetences).to.have.been.calledOnceWithExactly({
        campaignParticipationId,
        locale,
      });
      expect(result).to.be.instanceOf(CampaignParticipationResult);
      expect(result).to.deep.equal({
        id: campaignParticipationId,
        masteryRate: 0.42,
        pixScore: undefined,
        maxReachableLevel: 3,
        meanReachedLevel: 1.5,
        levelsPerCompetence: [
          {
            id: 'compA',
            index: '1.1',
            name: 'Competence A',
            description: 'desc A',
            maxLevel: 3,
            meanLevel: 1.5,
            levelsPerTube: [
              {
                id: 'tubeA',
                competenceId: 'compA',
                competenceName: 'Competence A',
                title: 'Sujet A',
                description: 'desc sujet A',
                maxLevel: 4,
                level: 2,
              },
              {
                id: 'tubeB',
                competenceId: 'compA',
                competenceName: 'Competence A',
                title: 'Sujet B',
                description: 'desc sujet B',
                maxLevel: 2,
                level: 1,
              },
            ],
          },
        ],
      });
    });

    it('should use fr-FR as default locale', async function () {
      // given
      sinon.stub(usecases, 'getResultLevelsPerTubesAndCompetences').resolves({
        id: 1,
        maxReachableLevel: 0,
        meanReachedLevel: 0,
        levelsPerCompetence: [],
        levelsPerTube: [],
      });

      // when
      await campaignParticipationsApi.getAssessmentCampaignParticipationResult({ campaignParticipationId: 1 });

      // then
      expect(usecases.getResultLevelsPerTubesAndCompetences).to.have.been.calledOnceWithExactly({
        campaignParticipationId: 1,
        locale: 'fr-FR',
      });
    });
  });

  describe('#getProfilesCollectionParticipationResult', function () {
    it('calls the shared profile usecase and returns a CampaignParticipationResult read-model', async function () {
      // given
      const userId = 1;
      const campaignId = 2;
      const locale = 'en';
      sinon.stub(usecases, 'getSharedCampaignParticipationProfile').resolves({
        id: 12,
        pixScore: 42,
        maxReachableLevel: 7,
        scorecards: [
          {
            id: '1_recCompetence1',
            competenceId: 'recCompetence1',
            index: '1.1',
            name: 'Competence 1',
            description: 'desc 1',
            level: 3,
          },
          {
            id: '1_recCompetence2',
            competenceId: 'recCompetence2',
            index: '1.2',
            name: 'Competence 2',
            description: 'desc 2',
            level: 0,
          },
        ],
      });

      // when
      const result = await campaignParticipationsApi.getProfilesCollectionParticipationResult({
        userId,
        campaignId,
        locale,
      });

      // then
      expect(usecases.getSharedCampaignParticipationProfile).to.have.been.calledOnceWithExactly({
        userId,
        campaignId,
        locale,
      });
      expect(result).to.be.instanceOf(CampaignParticipationResult);
      expect(result).to.deep.equal({
        id: 12,
        masteryRate: null,
        pixScore: 42,
        maxReachableLevel: 7,
        meanReachedLevel: undefined,
        levelsPerCompetence: [
          {
            id: 'recCompetence1',
            index: '1.1',
            name: 'Competence 1',
            description: 'desc 1',
            maxLevel: 7,
            meanLevel: 3,
            levelsPerTube: [],
          },
          {
            id: 'recCompetence2',
            index: '1.2',
            name: 'Competence 2',
            description: 'desc 2',
            maxLevel: 7,
            meanLevel: 0,
            levelsPerTube: [],
          },
        ],
      });
    });

    it('uses fr-FR as default locale', async function () {
      // given
      sinon.stub(usecases, 'getSharedCampaignParticipationProfile').resolves({ id: 12, pixScore: 0, scorecards: [] });

      // when
      await campaignParticipationsApi.getProfilesCollectionParticipationResult({ userId: 1, campaignId: 2 });

      // then
      expect(usecases.getSharedCampaignParticipationProfile).to.have.been.calledOnceWithExactly({
        userId: 1,
        campaignId: 2,
        locale: 'fr-FR',
      });
    });
  });
});
