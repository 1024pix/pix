import { expect } from 'chai';
import sinon from 'sinon';

import { BackfillCalibrationVersionsAndChallenges } from '../../../../src/certification/scripts/backfill-calibration-versions-and-challenges.js';
import { databaseBuilder, datamartBuilder, knex } from '../../../tooling/databases.js';

describe('Certification | Scripts | Integration | BackfillCalibrationVersionsAndChallenges', function () {
  let script;
  let logger;

  beforeEach(function () {
    script = new BackfillCalibrationVersionsAndChallenges();
    logger = { info: sinon.stub() };
  });

  function handle(options = {}) {
    return script.handle({ command: '', logger, options: { dryRun: false, ...options } });
  }

  it('creates a calibration_versions row and calibration_challenges for each certification_versions with challenges', async function () {
    // given
    const externalCalibrationId = 42;
    const calibratedAt = new Date('2026-05-10T12:00:00Z');
    const globalScoringConfiguration = [{ bounds: { max: -2, min: -6 }, meshLevel: 0 }];

    datamartBuilder.factory.buildCalibration({ id: externalCalibrationId, calibration_date: calibratedAt });
    await datamartBuilder.commit();

    const { id: versionId } = databaseBuilder.factory.buildCertificationVersion({
      scope: 'PIX_PLUS_DROIT',
      externalCalibrationId,
      globalScoringConfiguration,
      competencesScoringConfiguration: null,
    });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge1',
      discriminant: 1.5,
      difficulty: 2.0,
      versionId,
    });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge2',
      discriminant: 0.8,
      difficulty: -1.0,
      versionId,
    });
    await databaseBuilder.commit();

    // when
    await handle();

    // then
    const calibrationVersions = await knex('calibration_versions').select('*');
    expect(calibrationVersions).to.have.length(1);
    expect(calibrationVersions[0].scope).to.equal('PIX_PLUS_DROIT');
    expect(calibrationVersions[0].externalCalibrationId).to.equal(externalCalibrationId);
    expect(new Date(calibrationVersions[0].calibratedAt)).to.deep.equal(calibratedAt);
    expect(calibrationVersions[0].globalMeshes).to.deep.equal(globalScoringConfiguration);
    expect(calibrationVersions[0].competencesMeshes).to.be.null;

    const calibrationChallenges = await knex('calibration_challenges').select('*').orderBy('challengeId');
    expect(calibrationChallenges).to.have.length(2);
    expect(calibrationChallenges[0]).to.include({ challengeId: 'challenge1', discriminant: 1.5, difficulty: 2.0 });
    expect(calibrationChallenges[1]).to.include({ challengeId: 'challenge2', discriminant: 0.8, difficulty: -1.0 });

    const updatedVersion = await knex('certification_versions').where('id', versionId).first();
    expect(updatedVersion.calibrationVersionId).to.equal(calibrationVersions[0].id);
  });

  it('sets calibratedAt to null when certification_versions has no externalCalibrationId', async function () {
    // given
    const { id: versionId } = databaseBuilder.factory.buildCertificationVersion({
      scope: 'PIX_PLUS_DROIT',
      externalCalibrationId: null,
    });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({ challengeId: 'challenge1', versionId });
    await databaseBuilder.commit();

    // when
    await handle();

    // then
    const calibrationVersion = await knex('calibration_versions').first();
    expect(calibrationVersion.calibratedAt).to.be.null;
  });

  it('skips certification_versions without challenges (all null discriminant/difficulty)', async function () {
    // given
    const { id: versionIdNoChallenge } = databaseBuilder.factory.buildCertificationVersion({ scope: 'CORE' });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({
      challengeId: 'challenge-null',
      discriminant: null,
      difficulty: null,
      versionId: versionIdNoChallenge,
    });
    await databaseBuilder.commit();

    // when
    await handle();

    // then
    expect(await knex('calibration_versions').select('*')).to.have.length(0);
  });

  it('skips certification_versions without any challenges', async function () {
    // given
    databaseBuilder.factory.buildCertificationVersion({ scope: 'CORE' });
    await databaseBuilder.commit();

    // when
    await handle();

    // then
    expect(await knex('calibration_versions').select('*')).to.have.length(0);
  });

  it('skips certification_versions that already have a calibrationVersionId', async function () {
    // given
    const { id: existingCalibVersionId } = databaseBuilder.factory.buildCalibrationVersion({});
    const { id: versionId } = databaseBuilder.factory.buildCertificationVersion({ scope: 'CORE' });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({ challengeId: 'challenge1', versionId });
    await databaseBuilder.commit();
    await knex('certification_versions').update({ calibrationVersionId: existingCalibVersionId }).where({ id: versionId });

    // when
    await handle();

    // then
    expect(await knex('calibration_versions').select('*')).to.have.length(1);
    expect(await knex('calibration_challenges').select('*')).to.have.length(0);
  });

  it('does not persist any change when dryRun is true', async function () {
    // given
    const { id: versionId } = databaseBuilder.factory.buildCertificationVersion({ scope: 'CORE' });
    databaseBuilder.factory.buildCertificationFrameworksChallenge({ challengeId: 'challenge1', versionId });
    await databaseBuilder.commit();

    // when
    await handle({ dryRun: true });

    // then
    expect(await knex('calibration_versions').select('*')).to.have.length(0);
    expect(await knex('calibration_challenges').select('*')).to.have.length(0);
    const version = await knex('certification_versions').where('id', versionId).first();
    expect(version.calibrationVersionId).to.be.null;
  });
});
