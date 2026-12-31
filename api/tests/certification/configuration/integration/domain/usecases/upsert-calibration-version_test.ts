import { expect } from 'chai';

import { CALIBRATION_SCOPES } from '../../../../../../src/certification/configuration/domain/models/Calibration.js';
import { usecases } from '../../../../../../src/certification/configuration/domain/usecases/index.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { databaseBuilder, datamartBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex;
type CertificationVersionRow = {
  id: number;
  calibrationVersionId: number;
};
type CalibrationVersionRow = {
  id: number;
  externalCalibrationId: number;
  calibratedAt: Date;
  scope: string;
  globalMeshes: unknown;
  competencesMeshes: unknown;
};

describe('Certification | Configuration | Integration | Domain | UseCase | upsert calibration version', function () {
  describe('when certification version does not have a calibration version ID', function () {
    const externalCalibrationId = 987;
    const calibratedAt = new Date('2020-01-01');
    let certificationVersionId: number;
    beforeEach(async function () {
      certificationVersionId = databaseBuilder.factory.buildCertificationVersion({
        externalCalibrationId,
      }).id;
      await databaseBuilder.commit();

      datamartBuilder.factory.buildCalibration({
        id: externalCalibrationId,
        calibration_date: calibratedAt,
        scope: CALIBRATION_SCOPES.CORE,
      });
      await datamartBuilder.commit();
    });
    it('should create calibration version with information from datamart', async function () {
      // when
      await usecases.upsertCalibrationVersion({ certificationVersionId, externalCalibrationId });

      // then
      const certVersion = await knexConn<CertificationVersionRow>('certification_versions')
        .where({ id: certificationVersionId })
        .first();
      const calibrationVersion = await knexConn('calibration_versions')
        .where({ id: certVersion!.calibrationVersionId })
        .first<CalibrationVersionRow>();
      expect(calibrationVersion).to.include({
        externalCalibrationId,
        scope: SCOPES.CORE,
        globalMeshes: null,
        competencesMeshes: null,
      });
      expect(calibrationVersion?.calibratedAt).to.deep.equal(calibratedAt);
    });
    it('should update certification version with new calibration version', async function () {
      // when
      await usecases.upsertCalibrationVersion({ certificationVersionId, externalCalibrationId });

      // then
      const certificationVersion = await knexConn<CertificationVersionRow>('certification_versions')
        .where({ id: certificationVersionId })
        .first();
      expect(certificationVersion?.calibrationVersionId).to.be.a('number');
    });
  });
  describe('when certification version have a calibration version ID', function () {
    const externalCalibrationId = 987;
    const newExternalCalibrationId = 789;
    const calibratedAt = new Date('2020-01-01');
    const newCalibratedAt = new Date('2020-01-01');
    const calibrationVersionId = 222;

    let certificationVersionId: number;
    beforeEach(async function () {
      certificationVersionId = databaseBuilder.factory.buildCertificationVersion({
        externalCalibrationId,
      }).id;
      databaseBuilder.factory.buildCalibrationVersion({
        id: calibrationVersionId,
        externalCalibrationId,
        calibratedAt,
      });

      await databaseBuilder.commit();
      await knexConn('certification_versions').update({ calibrationVersionId }).where({ id: certificationVersionId });

      datamartBuilder.factory.buildCalibration({
        id: newExternalCalibrationId,
        calibration_date: newCalibratedAt,
        scope: CALIBRATION_SCOPES.CORE,
      });
      await datamartBuilder.commit();
    });

    it('should update calibration version with information from datamart', async function () {
      // when
      await usecases.upsertCalibrationVersion({
        certificationVersionId,
        externalCalibrationId: newExternalCalibrationId,
      });

      // then
      const calibrationVersion = await knexConn('calibration_versions')
        .where({ id: calibrationVersionId })
        .first<CalibrationVersionRow>();
      expect(calibrationVersion).to.include({
        id: calibrationVersionId,
        externalCalibrationId: newExternalCalibrationId,
        scope: SCOPES.CORE,
        globalMeshes: null,
        competencesMeshes: null,
      });
      expect(calibrationVersion?.calibratedAt).to.deep.equal(newCalibratedAt);
    });
    it('should update certification version with new calibration version', async function () {
      // when
      await usecases.upsertCalibrationVersion({
        certificationVersionId,
        externalCalibrationId: newExternalCalibrationId,
      });

      // then
      const certificationVersion = await knexConn<CertificationVersionRow>('certification_versions')
        .where({ id: certificationVersionId })
        .first();
      expect(certificationVersion?.calibrationVersionId).equals(calibrationVersionId);
    });
  });

  describe('when external calibration is not found in datamart', function () {
    it('should throw a NotFoundError', async function () {
      // given
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion().id;
      await databaseBuilder.commit();
      await datamartBuilder.commit();

      // when / then
      await expect(
        usecases.upsertCalibrationVersion({
          certificationVersionId,
          externalCalibrationId: 999,
        }),
      ).to.be.rejectedWith(NotFoundError);
    });
  });
});
