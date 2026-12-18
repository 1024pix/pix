import { expect } from 'chai';
import type { Knex } from 'knex';

import { usecases } from '../../../../../../src/certification/configuration/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex as Knex;

describe('Certification | Configuration | Integration | Domain | UseCase | delete calibration version', function () {
  describe('when certification version have a calibration version ID', function () {
    it('should delete calibration version', async function () {
      const calibrationVersionId = 222;
      const certificationVersionId = databaseBuilder.factory.buildCertificationVersion().id;
      databaseBuilder.factory.buildCalibrationVersion({
        id: calibrationVersionId,
      });

      await databaseBuilder.commit();
      await knexConn('certification_versions').update({ calibrationVersionId }).where({ id: certificationVersionId });

      // when
      await usecases.deleteCalibrationVersion({
        certificationVersionId,
      });

      // then
      const result = await knexConn('calibration_versions').where({ id: calibrationVersionId });
      expect(result).to.deep.equal([]);
    });
  });
});
