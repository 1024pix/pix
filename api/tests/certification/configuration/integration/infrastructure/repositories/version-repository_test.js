import { expect } from 'chai';

import { Version, VERSION_STATUSES } from '../../../../../../src/certification/configuration/domain/models/Version.js';
import * as versionRepository from '../../../../../../src/certification/configuration/infrastructure/repositories/version-repository.js';
import { DEFAULT_SESSION_DURATION_MINUTES } from '../../../../../../src/certification/shared/domain/constants.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { PIX_COUNT_BY_LEVEL } from '../../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Configuration | Integration | Repository | Version', function () {
  describe('#save', function () {
    context('when the saved certification version does not exist', function () {
      it('should insert the new certification version', async function () {
        // given
        const challengesConfiguration = {
          maximumAssessmentLength: 32,
          limitToOneQuestionPerTube: true,
          defaultCandidateCapacity: -8,
        };
        const version = domainBuilder.certification.configuration
          .versionBuilder()
          .asActive({ startDate: new Date('2025-06-01') })
          .withParameters({
            scope: SCOPES.PIX_PLUS_DROIT,
            assessmentDuration: DEFAULT_SESSION_DURATION_MINUTES,
            minimumAnswersRequiredToValidateACertification: 123,
            comments: 'COUCOU',
            status: VERSION_STATUSES.ACTIVE,
            globalScoringConfiguration: [{ meshLevel: 0, bounds: { min: -8, max: -1.4 } }],
            competencesScoringConfiguration: [
              {
                competence: '1.1',
                values: [{ bounds: { max: -2, min: -10 }, competenceLevel: 0 }],
              },
            ],
            challengesConfiguration,
            tubeIds: ['rec123', 'rec456', 'rec789'],
          })
          .insertToDB({ databaseBuilder });

        await databaseBuilder.commit();

        // when
        const versionId = await versionRepository.create(version);

        // then
        const savedVersion = await versionRepository.getById({ id: versionId });
        expect(savedVersion).deepEqualInstanceOmitting(version, ['id']);
      });
    });
  });
  describe('update', function () {
    context('when the certification to update exists', function () {
      it('should update the certification version', async function () {
        // given
        const challengesConfiguration = {
          maximumAssessmentLength: 32,
          limitToOneQuestionPerTube: true,
          defaultCandidateCapacity: -8,
        };

        const version = domainBuilder.certification.configuration
          .versionBuilder()
          .asActive({ startDate: new Date('2025-06-01') })
          .withParameters({
            scope: SCOPES.PIX_PLUS_DROIT,
            assessmentDuration: DEFAULT_SESSION_DURATION_MINUTES,
            minimumAnswersRequiredToValidateACertification: 123,
            comments: 'COUCOU',
            status: VERSION_STATUSES.ACTIVE,
            globalScoringConfiguration: [{ meshLevel: 0, bounds: { min: -8, max: -1.4 } }],
            competencesScoringConfiguration: [
              {
                competence: '1.1',
                values: [{ bounds: { max: -2, min: -10 }, competenceLevel: 0 }],
              },
            ],
            challengesConfiguration,
            tubeIds: ['rec123', 'rec456', 'rec789'],
          })
          .insertToDB({ databaseBuilder });
        await databaseBuilder.commit();

        const alteredVersion = domainBuilder.certification.configuration
          .versionBuilder()
          .copy(version)
          .withParameters({
            assessmentDuration: 11111,
            minimumAnswersRequiredToValidateACertification: 22222,
            comments: 'COUCOU 2 le retour',
          })
          .build();

        await versionRepository.update(alteredVersion);

        // then
        const updatedVersion = await versionRepository.getById({ id: version.id });
        expect(updatedVersion).to.deepEqualInstance(alteredVersion);
      });
    });
  });
  describe('#findAllByScope', function () {
    it('returns all the versions of a given scope', async function () {
      // given
      const scope = SCOPES.PIX_PLUS_DROIT;

      const oldConfig = {
        maximumAssessmentLength: 32,
        challengesBetweenSameCompetence: 2,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.25,
        defaultCandidateCapacity: -1,
        defaultProbabilityToPickChallenge: 10,
      };
      const archivedVersion = domainBuilder.certification.configuration
        .versionBuilder()
        .asArchived({ startDate: new Date('2025-01-01'), expirationDate: new Date('2025-05-31') })
        .withParameters({
          scope,
          tubeIds: ['rec123', 'rec5678'],
          id: 1000,
          assessmentDuration: 90,
          globalScoringConfiguration: [{ config: 'old' }],
          competencesScoringConfiguration: [{ config: 'old' }],
          challengesConfiguration: oldConfig,
        })
        .insertToDB({ databaseBuilder });

      const middleConfig = {
        maximumAssessmentLength: 31,
        challengesBetweenSameCompetence: 2,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.25,
        defaultCandidateCapacity: -2,
        defaultProbabilityToPickChallenge: 20,
      };
      const archivedVersion2 = domainBuilder.certification.configuration
        .versionBuilder()
        .asArchived({ startDate: new Date('2025-03-01'), expirationDate: new Date('2025-08-31') })
        .withParameters({
          scope,
          tubeIds: ['rec123', 'rec5678'],
          id: 10000,
          assessmentDuration: 100,
          globalScoringConfiguration: [{ config: 'middle' }],
          competencesScoringConfiguration: [{ config: 'middle' }],
          challengesConfiguration: middleConfig,
        })
        .insertToDB({ databaseBuilder });

      const activeConfig = {
        maximumAssessmentLength: 30,
        challengesBetweenSameCompetence: 2,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.25,
        defaultCandidateCapacity: -3,
        defaultProbabilityToPickChallenge: 30,
      };

      const activeVersion = domainBuilder.certification.configuration
        .versionBuilder()
        .asActive({ startDate: new Date('2025-06-01') })
        .withParameters({
          scope,
          tubeIds: ['rec123', 'rec5678'],
          id: 100,
          assessmentDuration: 120,
          globalScoringConfiguration: [{ config: 'latest' }],
          competencesScoringConfiguration: [{ config: 'latest' }],
          challengesConfiguration: activeConfig,
        })
        .insertToDB({ databaseBuilder });

      const aWeDoNotCareConfig = {
        maximumAssessmentLength: 29,
        challengesBetweenSameCompetence: 2,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.25,
        defaultCandidateCapacity: -8,
        defaultProbabilityToPickChallenge: 40,
      };
      const aScopeWeAreNotInterestedIn = SCOPES.CORE;
      domainBuilder.certification.configuration
        .versionBuilder()
        .asActive({ startDate: new Date('2025-10-01') })
        .withParameters({
          scope: aScopeWeAreNotInterestedIn,
          tubeIds: ['rec123', 'rec5678'],
          id: 2,
          assessmentDuration: 150,
          globalScoringConfiguration: [{ other: 'scope' }],
          challengesConfiguration: aWeDoNotCareConfig,
        })
        .insertToDB({ databaseBuilder });

      await databaseBuilder.commit();

      // when
      const versions = await versionRepository.findAllByScope({ scope });

      // then
      expect(versions).to.deepEqualArray([activeVersion, archivedVersion, archivedVersion2]);
    });

    context('when no version exists for the scope', function () {
      it('return an empty array', async function () {
        // given
        const scope = SCOPES.PIX_PLUS_EDU_CPE;

        domainBuilder.certification.configuration
          .versionBuilder()
          .asActive({ startDate: new Date('2025-01-01') })
          .withParameters({ scope: SCOPES.CORE, tubeIds: ['rec123'], assessmentDuration: 90 })
          .insertToDB({ databaseBuilder });

        await databaseBuilder.commit();

        // when
        const versions = await versionRepository.findAllByScope({ scope });

        // then
        expect(versions).to.deepEqualArray([]);
      });
    });
  });

  describe('#getById', function () {
    it('should return the version with the given id', async function () {
      // given
      const scope = SCOPES.PIX_PLUS_DROIT;
      const expectedConfig = {
        maximumAssessmentLength: 30,
        challengesBetweenSameCompetence: 2,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.25,
        defaultCandidateCapacity: 1,
        defaultProbabilityToPickChallenge: 51,
      };
      const globalScoringConfiguration = [{ config: 'test' }];
      const competencesScoringConfiguration = [{ config: 'test' }];
      const version = domainBuilder.certification.configuration
        .versionBuilder()
        .asArchived({ startDate: new Date('2025-06-01'), expirationDate: new Date('2025-12-31') })
        .withParameters({
          scope,
          tubeIds: ['rec123', 'rec5678'],
          assessmentDuration: 120,
          globalScoringConfiguration,
          competencesScoringConfiguration,
          challengesConfiguration: expectedConfig,
        })
        .insertToDB({ databaseBuilder });

      await databaseBuilder.commit();

      // when
      const result = await versionRepository.getById({ id: version.id });

      // then
      const expectedMaxReachableLevel = globalScoringConfiguration.length - 1;
      const expectedMaxReachablePixScore =
        expectedMaxReachableLevel * competencesScoringConfiguration.length * PIX_COUNT_BY_LEVEL - 1;
      expect(result).to.be.instanceOf(Version);
      expect(result.id).to.equal(version.id);
      expect(result.scope).to.equal(scope);
      expect(result.startDate).to.deep.equal(new Date('2025-06-01'));
      expect(result.expirationDate).to.deep.equal(new Date('2025-12-31'));
      expect(result.assessmentDuration).to.equal(120);
      expect(result.globalScoringConfiguration).to.deep.equal(globalScoringConfiguration);
      expect(result.competencesScoringConfiguration).to.deep.equal(competencesScoringConfiguration);
      expect(result.challengesConfiguration).to.deep.equal(expectedConfig);
      expect(result.tubeIds).to.deep.equal(['rec123', 'rec5678']);
      expect(result.maxReachableLevel).to.equal(expectedMaxReachableLevel);
      expect(result.maxReachablePixScore).to.equal(expectedMaxReachablePixScore);
    });

    context('when the version does not exist', function () {
      it('should return null', async function () {
        // given
        const nonExistentVersionId = 99999;

        // when
        const nullVersion = await versionRepository.getById({ id: nonExistentVersionId });

        // then
        expect(nullVersion).to.be.null;
      });
    });
  });

  describe('#findAll', function () {
    it('should return all the versions ordered by id', async function () {
      // given
      const scopeDroit = Frameworks.DROIT;
      const expectedConfigDroit = {
        maximumAssessmentLength: 30,
        challengesBetweenSameCompetence: 2,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.25,
        defaultCandidateCapacity: 1,
        defaultProbabilityToPickChallenge: 51,
      };
      const versionDroit = domainBuilder.certification.configuration
        .versionBuilder()
        .asArchived({ startDate: new Date('2025-06-01'), expirationDate: new Date('2025-12-31') })
        .withParameters({
          scope: scopeDroit,
          tubeIds: ['rec1234', 'rec5678'],
          id: 3,
          assessmentDuration: 120,
          minimumAnswersRequiredToValidateACertification: 1,
          globalScoringConfiguration: [{ config: 'testDroit' }],
          competencesScoringConfiguration: [{ config: 'testDroit' }],
          challengesConfiguration: expectedConfigDroit,
          comments: 'versionDroit',
        })
        .insertToDB({ databaseBuilder });
      const scopeCoreOld = Frameworks.CORE;
      const expectedConfigCoreOld = {
        maximumAssessmentLength: 1,
        challengesBetweenSameCompetence: 3,
        limitToOneQuestionPerTube: true,
        enablePassageByAllCompetences: true,
        variationPercent: 0.5,
        defaultCandidateCapacity: 4,
        defaultProbabilityToPickChallenge: 5,
      };
      const versionCoreOld = domainBuilder.certification.configuration
        .versionBuilder()
        .asArchived({ startDate: new Date('2024-01-01'), expirationDate: new Date('2025-12-31') })
        .withParameters({
          scope: scopeCoreOld,
          tubeIds: ['rec1234', 'rec5678'],
          id: 2,
          assessmentDuration: 66,
          minimumAnswersRequiredToValidateACertification: 2,
          globalScoringConfiguration: [{ config: 'testCoreOld' }],
          competencesScoringConfiguration: [{ config: 'testCoreOld' }],
          challengesConfiguration: expectedConfigCoreOld,
          comments: 'versionCoreOld',
        })
        .insertToDB({ databaseBuilder });
      const scopeCoreNew = Frameworks.CORE;
      const expectedConfigCoreNew = {
        maximumAssessmentLength: 10,
        challengesBetweenSameCompetence: 30,
        limitToOneQuestionPerTube: false,
        enablePassageByAllCompetences: false,
        variationPercent: 0.75,
        defaultCandidateCapacity: 40,
        defaultProbabilityToPickChallenge: 50,
      };
      const versionCoreNew = domainBuilder.certification.configuration
        .versionBuilder()
        .asActive({ startDate: new Date('2026-01-01') })
        .withParameters({
          scope: scopeCoreNew,
          tubeIds: ['rec1234', 'rec5678'],
          id: 1,
          assessmentDuration: 3,
          minimumAnswersRequiredToValidateACertification: 3,
          globalScoringConfiguration: [{ config: 'testCoreNew' }],
          competencesScoringConfiguration: [{ config: 'testCoreNew' }],
          challengesConfiguration: expectedConfigCoreNew,
          comments: 'versionCoreNew',
        })
        .insertToDB({ databaseBuilder });

      await databaseBuilder.commit();

      // when
      const result = await versionRepository.findAll();

      // then
      expect(result).to.deepEqualArray([versionCoreNew, versionCoreOld, versionDroit]);
    });
  });

  describe('#remove', function () {
    it('should delete a draft certification version ', async function () {
      const certificationVersion = domainBuilder.certification.configuration
        .versionBuilder()
        .withParameters({ scope: SCOPES.CORE, tubeIds: ['rec123'] })
        .insertToDB({ databaseBuilder });

      await databaseBuilder.commit();

      await versionRepository.remove(certificationVersion.id);

      const matchingCertificationVersions = await knex
        .from('certification_versions')
        .where({ id: certificationVersion.id });
      expect(matchingCertificationVersions).to.be.empty;

      const certificationVersionTubeIds = await knex('certification_versions_tubes').where({
        version_id: certificationVersion.id,
      });
      expect(certificationVersionTubeIds).to.be.empty;
    });
  });

  describe('#findActiveByScope', function () {
    it('returns the active version for the given scope', async function () {
      // given
      const activeVersion = domainBuilder.certification.configuration
        .versionBuilder()
        .asActive({ startDate: new Date('2025-01-01') })
        .withParameters({ scope: SCOPES.CORE, tubeIds: ['rec1'] })
        .insertToDB({ databaseBuilder });
      domainBuilder.certification.configuration
        .versionBuilder()
        .asDraft({ startDate: new Date('2025-01-01') })
        .withParameters({ scope: SCOPES.CORE, tubeIds: ['rec1'] })
        .insertToDB({ databaseBuilder });
      await databaseBuilder.commit();

      // when
      const result = await versionRepository.findActiveByScope({ scope: SCOPES.CORE });

      // then
      expect(result.id).to.equal(activeVersion.id);
      expect(result.status).to.equal('active');
    });

    it('returns null when there is no active version for the given scope', async function () {
      // given
      domainBuilder.certification.configuration
        .versionBuilder()
        .asDraft({ startDate: new Date('2025-01-01') })
        .withParameters({ scope: SCOPES.CORE, tubeIds: ['rec1'] })
        .insertToDB({ databaseBuilder });
      await databaseBuilder.commit();

      // when
      const result = await versionRepository.findActiveByScope({ scope: SCOPES.CORE });

      // then
      expect(result).to.be.null;
    });
  });

  describe('#getCalibrationVersionById', function () {
    it('return calibrationVersionId for the given certificationVersionId', async function () {
      // given

      const calibrationVersionId = 20;

      const version = domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      databaseBuilder.factory.buildCalibrationVersion({ id: calibrationVersionId });

      await databaseBuilder.commit();
      await knex('certification_versions').update({ calibrationVersionId }).where({ id: version.id });

      // when
      const result = await versionRepository.getCalibrationVersionById(version.id);

      // then
      expect(result).to.equal(calibrationVersionId);
    });
    it('return null when calibrationVersionId is null', async function () {
      // given
      const version = domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });

      await databaseBuilder.commit();

      // when
      const result = await versionRepository.getCalibrationVersionById(version.id);

      // then
      expect(result).to.be.null;
    });
  });

  describe('#setCalibrationVersionById', function () {
    it('updates certificationVersion of given id with calibrationVersionId', async function () {
      // given

      const calibrationVersionId = 20;

      const version = domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      databaseBuilder.factory.buildCalibrationVersion({ id: calibrationVersionId });
      await databaseBuilder.commit();

      // when
      await versionRepository.setCalibrationVersionById(version.id, calibrationVersionId);

      const result = await knex('certification_versions').where({ id: version.id }).first();
      // then
      expect(result.calibrationVersionId).to.equal(calibrationVersionId);
    });
  });

  describe('#unsetCalibrationVersionById', function () {
    it('should remove relation to calibrationVersion on certificationVersion of given id', async function () {
      // given

      const calibrationVersionId = 20;

      const version = domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      domainBuilder.certification.configuration.versionBuilder().insertToDB({ databaseBuilder });
      databaseBuilder.factory.buildCalibrationVersion({ id: calibrationVersionId });
      await databaseBuilder.commit();
      await knex('certification_versions').update({ calibrationVersionId }).where({ id: version.id });

      // when
      await versionRepository.unsetCalibrationVersionById(version.id);

      const result = await knex('certification_versions').where({ id: version.id }).first();
      // then
      expect(result.calibrationVersionId).to.be.null;
    });
  });
});
