import { expect } from 'chai';

import { usecases } from '../../../../../../src/certification/configuration/domain/usecases/index.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex;

describe('Certification | Configuration | Integration | Domain | UseCase | update calibration version scoring', function () {
  describe('when certification version does not have a calibration version ID', function () {
    it('should throw a NotFoundError', async function () {
      // given
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion().id;
      await databaseBuilder.commit();

      // when / then
      await expect(
        usecases.updateCalibrationVersionScoring({
          certificationVersionId,
          globalMeshes: [{ bounds: { max: 2, min: -2 }, meshLevel: 0 }],
        }),
      ).to.be.rejectedWith(NotFoundError);
    });
  });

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

      databaseBuilder.factory.buildCalibrationVersion({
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

      // when
      await usecases.updateCalibrationVersionScoring({
        certificationVersionId: certificationVersionId,
        globalMeshes,
        competencesMeshes,
      });

      // then
      const updatedCalibrationVersion = await knexConn('calibration_versions')
        .where({ id: calibrationVersionId })
        .first<{ globalMeshes: unknown; competencesMeshes: unknown }>();
      expect(updatedCalibrationVersion?.globalMeshes).to.deep.equal(globalMeshes);
      expect(updatedCalibrationVersion?.competencesMeshes).to.deep.equal(competencesMeshes);
    });
  });
});
