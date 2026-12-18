import { expect } from 'chai';
import type { Knex } from 'knex';

import { CalibrationVersion } from '../../../../../../src/certification/configuration/domain/models/CalibrationVersion.ts';
import { usecases } from '../../../../../../src/certification/configuration/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex as Knex;

describe('Certification | Configuration | Integration | Domain | UseCase | update calibration version scoring', function () {
  describe('when certification have a calibration version ID', function () {
    it('should update meshes calibration version', async function () {
      // given
      const calibrationVersionId = 20;
      const externalCalibrationId = 987;
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion({
        externalCalibrationId,
      }).id;

      const oldGlobalMeshes = [{ bounds: { max: 8, min: -8 }, meshLevel: 0 }];
      const oldCompetencesMeshes = [
        { values: { bounds: { max: 8, min: -8 }, competenceLevel: 0 }, competenceId: 'updatedCompetenceId' },
      ];

      const oldCalibrationVersion = databaseBuilder.factory.buildCalibrationVersion({
        id: calibrationVersionId,
        globalMeshes: oldGlobalMeshes,
        competencesMeshes: oldCompetencesMeshes,
      });

      await databaseBuilder.commit();
      await knexConn('certification_versions').update({ calibrationVersionId }).where({ id: certificationVersionId });

      const globalMeshes = [{ bounds: { max: 2, min: -2 }, meshLevel: 0 }];
      const competencesMeshes = [
        { values: { bounds: { max: 2, min: -2 }, competenceLevel: 0 }, competenceId: 'updatedCompetenceId' },
      ];

      const expectedCalibrationVersion = new CalibrationVersion({
        ...oldCalibrationVersion,
        globalMeshes,
        competencesMeshes,
      });

      // when
      const result = await usecases.updateCalibrationVersionScoring({
        certificationVersionId: certificationVersionId,
        globalMeshes,
        competencesMeshes,
      });

      // then
      expect(result).to.deep.equal(expectedCalibrationVersion);
    });
  });
});
