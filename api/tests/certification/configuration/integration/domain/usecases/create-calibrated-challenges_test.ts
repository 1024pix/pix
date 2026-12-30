import { expect } from 'chai';

import { usecases } from '../../../../../../src/certification/configuration/domain/usecases/index.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { databaseBuilder, datamartBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex;

describe('Certification | Configuration | Integration | Domain | UseCase | create calibrated challenges', function () {
  describe('when certification version has a calibration version ID', function () {
    const externalCalibrationId = 987;

    it('should write only calibrated challenges whose tube is in the version to calibration_challenges table', async function () {
      // given
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion({
        externalCalibrationId,
      }).id;
      databaseBuilder.factory.buildCertificationVersionTube({ versionId: certificationVersionId, tubeId: 'tubeA' });
      const calibrationVersion = databaseBuilder.factory.buildCalibrationVersion({
        externalCalibrationId,
        scope: SCOPES.CORE,
        calibratedAt: new Date('2020-01-01'),
      });
      await databaseBuilder.commit();
      await knexConn('certification_versions')
        .update({ calibrationVersionId: calibrationVersion.id })
        .where({ id: certificationVersionId });

      datamartBuilder.factory.buildCalibration({ id: externalCalibrationId, scope: 'COEUR' });
      datamartBuilder.factory.buildDatamartActiveCalibratedChallenge({
        calibrationId: externalCalibrationId,
        challengeId: 'challengeA',
        alpha: 1.5,
        delta: -0.5,
      });
      datamartBuilder.factory.buildDatamartActiveCalibratedChallenge({
        calibrationId: externalCalibrationId,
        challengeId: 'challengeB',
        alpha: 2.1,
        delta: 0.3,
      });

      databaseBuilder.factory.learningContent.build({
        skills: [
          { id: 'skillA', tubeId: 'tubeA' },
          { id: 'skillB', tubeId: 'tubeB' },
        ],
        challenges: [
          { id: 'challengeA', skillId: 'skillA' },
          { id: 'challengeB', skillId: 'skillB' },
        ],
      });

      await databaseBuilder.commit();
      await datamartBuilder.commit();

      // when
      await usecases.createCalibratedChallenges({ certificationVersionId });

      // then
      const rows = await knexConn('calibration_challenges').where({ calibrationVersionId: calibrationVersion.id });
      expect(rows).to.have.lengthOf(1);
      expect(rows[0]).to.include({ challengeId: 'challengeA', discriminant: 1.5, difficulty: -0.5 });
    });
  });

  describe('when certification version does not have a calibration version ID', function () {
    it('should throw a NotFoundError', async function () {
      // given
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion({
        externalCalibrationId: 987,
      }).id;
      await databaseBuilder.commit();

      // when / then
      await expect(usecases.createCalibratedChallenges({ certificationVersionId })).to.be.rejectedWith(NotFoundError);
    });
  });

  describe('when certification version does not have an external calibration ID', function () {
    it('should throw a NotFoundError', async function () {
      // given
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion().id;
      const calibrationVersion = databaseBuilder.factory.buildCalibrationVersion();
      await databaseBuilder.commit();
      await knexConn('certification_versions')
        .update({ calibrationVersionId: calibrationVersion.id })
        .where({ id: certificationVersionId });

      // when / then
      await expect(usecases.createCalibratedChallenges({ certificationVersionId })).to.be.rejectedWith(NotFoundError);
    });
  });

  describe('when calibration is not found in datamart', function () {
    it('should throw a NotFoundError', async function () {
      // given
      const externalCalibrationId = 987;
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion({
        externalCalibrationId,
      }).id;
      const calibrationVersion = databaseBuilder.factory.buildCalibrationVersion({ externalCalibrationId });
      await databaseBuilder.commit();
      await knexConn('certification_versions')
        .update({ calibrationVersionId: calibrationVersion.id })
        .where({ id: certificationVersionId });
      await datamartBuilder.commit();

      // when / then
      await expect(usecases.createCalibratedChallenges({ certificationVersionId })).to.be.rejectedWith(NotFoundError);
    });
  });
});
