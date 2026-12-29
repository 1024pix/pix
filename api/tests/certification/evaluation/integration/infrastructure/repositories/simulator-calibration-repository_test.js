import { expect } from 'chai';

import { knex } from '../../../../../../db/knex-database-connection.js';
import * as simulatorCalibrationRepository from '../../../../../../src/certification/evaluation/infrastructure/repositories/simulator-calibration-repository.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Evaluation | Integration | Repository | simulator-calibration-repository', function () {
  let versionId;

  beforeEach(async function () {
    simulatorCalibrationRepository.clearCache();
    ({ id: versionId } = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({ scope: SCOPES.CORE })
      .insertToDB({ databaseBuilder }));
    const { id: otherVersionId } = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({ scope: SCOPES.CORE })
      .insertToDB({ databaseBuilder });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge2',
      versionId,
      difficulty: 0.5,
      discriminant: 2,
    });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge1',
      versionId,
      difficulty: -2,
      discriminant: 1.2,
    });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'notCalibrated',
      versionId,
      difficulty: null,
      discriminant: null,
    });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'otherVersion',
      versionId: otherVersionId,
    });
    await databaseBuilder.commit();
  });

  afterEach(function () {
    simulatorCalibrationRepository.clearCache();
  });

  describe('#findByVersionId', function () {
    it('should return the calibrated challenges of the version, ordered by challenge id', async function () {
      // when
      const calibrations = await simulatorCalibrationRepository.findByVersionId({ versionId });

      // then
      expect(calibrations).to.deep.equal([
        { challengeId: 'challenge1', difficulty: -2, discriminant: 1.2 },
        { challengeId: 'challenge2', difficulty: 0.5, discriminant: 2 },
      ]);
    });

    it('should read the calibrations of a version from the cache once loaded', async function () {
      // given
      await simulatorCalibrationRepository.findByVersionId({ versionId });
      await knex('certification-frameworks-challenges').where({ versionId }).update({ difficulty: 9 });

      // when
      const calibrations = await simulatorCalibrationRepository.findByVersionId({ versionId });

      // then
      expect(calibrations.map(({ difficulty }) => difficulty)).to.deep.equal([-2, 0.5]);
    });

    it('should not cache a version without calibration', async function () {
      // given
      const { id: emptyVersionId } = domainBuilder.certification.configuration
        .versionBuilder()
        .withParameters({ scope: SCOPES.CORE })
        .insertToDB({ databaseBuilder });
      await databaseBuilder.commit();
      await simulatorCalibrationRepository.findByVersionId({ versionId: emptyVersionId });
      databaseBuilder.factory.buildCertificationFrameworksChallenge({ challengeId: 'late', versionId: emptyVersionId });
      await databaseBuilder.commit();

      // when
      const calibrations = await simulatorCalibrationRepository.findByVersionId({ versionId: emptyVersionId });

      // then
      expect(calibrations.map(({ challengeId }) => challengeId)).to.deep.equal(['late']);
    });
  });
});
