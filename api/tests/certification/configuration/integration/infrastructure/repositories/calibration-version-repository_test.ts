import { expect } from 'chai';
import type { Knex } from 'knex';

import {
  CalibrationVersion,
  type CalibrationVersionDTO,
} from '../../../../../../src/certification/configuration/domain/models/CalibrationVersion.ts';
import * as calibrationVersionRepository from '../../../../../../src/certification/configuration/infrastructure/repositories/calibration-version-repository.ts';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex as Knex;

describe('Certification | Configuration | Integration | Repository | calibration version repository', function () {
  describe('#getById', function () {
    it('returns null if calibration version does not exists', async function () {
      // when
      const calibrationVersion = await calibrationVersionRepository.getById(222);

      // then
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      expect(calibrationVersion).to.be.null;
    });

    it('returns calibration version', async function () {
      // given
      const calibrationVersionId = 222;
      const calibratedVersionDTO = databaseBuilder.factory.buildCalibrationVersion({ id: calibrationVersionId });
      await databaseBuilder.commit();

      const expectedCalibrationVersion = new CalibrationVersion({
        ...calibratedVersionDTO,
        globalMeshes: null,
        competencesMeshes: null,
      });

      // when
      const calibrationVersion = await calibrationVersionRepository.getById(calibrationVersionId);

      // then
      expect(calibrationVersion).to.deep.equal(expectedCalibrationVersion);
    });
  });

  describe('#createOrUpdate', function () {
    it('should create a new calibration version', async function () {
      // given
      const calibrationVersionToCreate = new CalibrationVersion({
        externalCalibrationId: 12,
        globalMeshes: null,
        competencesMeshes: null,
        calibratedAt: new Date('2000-12-20'),
        scope: SCOPES.CORE,
      });

      // when
      await calibrationVersionRepository.createOrUpdate(calibrationVersionToCreate);

      // then
      const calibrationVersions = await knexConn<CalibrationVersionDTO>('calibration_versions');

      expect(calibrationVersions).to.deep.equal([
        {
          id: calibrationVersions[0].id,
          externalCalibrationId: 12,
          globalMeshes: null,
          competencesMeshes: null,
          calibratedAt: new Date('2000-12-20'),
          scope: SCOPES.CORE,
        },
      ]);
    });

    it('should update a calibration version', async function () {
      // given
      const calibratedVersionDTO = databaseBuilder.factory.buildCalibrationVersion({
        externalCalibrationId: 11,
        calibratedAt: new Date('2000-12-20'),
        globalMeshes: null,
        competencesMeshes: null,
        scope: SCOPES.CORE,
      });

      const calibrationVersionToUpdate = new CalibrationVersion({
        ...calibratedVersionDTO,
        externalCalibrationId: 22,
        globalMeshes: null,
        competencesMeshes: null,
      });
      // when

      await calibrationVersionRepository.createOrUpdate(calibrationVersionToUpdate);

      // then
      const calibrationVersions = await knexConn<CalibrationVersionDTO>('calibration_versions');

      expect(calibrationVersions).to.deep.equal([
        {
          id: calibrationVersions[0].id,
          externalCalibrationId: 22,
          globalMeshes: null,
          competencesMeshes: null,
          calibratedAt: new Date('2000-12-20'),
          scope: SCOPES.CORE,
        },
      ]);
    });
  });

  describe('#deleteCalibrationVersion', function () {
    it('should delete the calibration version', async function () {
      // given
      const calibrationVersionIdToDelete = 222;
      const calibrationVersionIdToKeep = 444;
      databaseBuilder.factory.buildCalibrationVersion({ id: calibrationVersionIdToDelete });
      const calibratedVersionDTO = databaseBuilder.factory.buildCalibrationVersion({ id: calibrationVersionIdToKeep });
      await databaseBuilder.commit();

      const calibrationVersionToKeep = new CalibrationVersion({
        ...calibratedVersionDTO,
        globalMeshes: null,
        competencesMeshes: null,
      });

      // when
      await calibrationVersionRepository.deleteCalibrationVersion(calibrationVersionIdToDelete);

      // then
      const calibrationVersions = await knexConn('calibration_versions');
      expect(calibrationVersions).to.deep.equal([calibrationVersionToKeep]);
    });
  });
});
