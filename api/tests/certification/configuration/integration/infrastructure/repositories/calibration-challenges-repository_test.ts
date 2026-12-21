import { expect } from 'chai';
import type { Knex } from 'knex';

import * as calibratedChallengesRepository from '../../../../../../src/certification/configuration/infrastructure/repositories/calibration-challenges-repository.ts';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

const knexConn = knex as Knex;

describe('Certification | Configuration | Integration | Repository | CalibratedChallengesRepository', function () {
  describe('#saveMany', function () {
    it('inserts all calibrated challenges for the given calibration version id', async function () {
      // given
      const calibrationVersionId = databaseBuilder.factory.buildCalibrationVersion({
        scope: SCOPES.CORE,
        calibratedAt: new Date('2025-01-01'),
      }).id!;
      await databaseBuilder.commit();

      const calibratedChallenges = [
        { challengeId: 'chalA', tubeId: 'tubeA', alpha: 1.5, delta: -0.5 },
        { challengeId: 'chalB', tubeId: 'tubeB', alpha: 2.1, delta: 0.3 },
      ];

      // when
      await calibratedChallengesRepository.saveMany({
        calibratedChallenges,
        calibrationVersionId,
      });

      // then
      const rows = await knexConn('calibration_challenges').where({ calibrationVersionId }).orderBy('challengeId');
      expect(rows).to.have.lengthOf(2);
      expect(rows[0]).to.include({
        challengeId: 'chalA',
        discriminant: 1.5,
        difficulty: -0.5,
        calibrationVersionId,
      });
      expect(rows[1]).to.include({
        challengeId: 'chalB',
        discriminant: 2.1,
        difficulty: 0.3,
        calibrationVersionId,
      });
    });
  });
});
