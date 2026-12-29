import { expect } from 'chai';
import sinon from 'sinon';

import { getSimulatorChallengeBank } from '../../../../../../src/certification/evaluation/domain/usecases/get-simulator-challenge-bank.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

describe('Unit | Domain | Usecases | get-simulator-challenge-bank', function () {
  it('should return the calibrated challenges of the version in the locale', async function () {
    // given
    const version = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({ scope: SCOPES.CORE, id: 12 })
      .build();
    const challenges = [domainBuilder.certification.evaluation.buildCalibratedChallenge({ id: 'challenge1' })];
    const versionApi = { getById: sinon.stub().withArgs({ id: 12 }).resolves(version) };
    const calibratedChallengeRepository = {
      findActiveFlashCompatible: sinon.stub().withArgs({ locale: 'fr-fr', version }).resolves(challenges),
    };

    // when
    const bank = await getSimulatorChallengeBank({
      versionId: 12,
      locale: 'fr-fr',
      versionApi,
      calibratedChallengeRepository,
    });

    // then
    expect(bank).to.equal(challenges);
  });

  it('should throw a NotFoundError when the version does not exist', async function () {
    // given
    const versionApi = { getById: sinon.stub().resolves(null) };
    const calibratedChallengeRepository = { findActiveFlashCompatible: sinon.stub() };

    // when
    const error = await catchErr(getSimulatorChallengeBank)({
      versionId: 404,
      locale: 'fr-fr',
      versionApi,
      calibratedChallengeRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(calibratedChallengeRepository.findActiveFlashCompatible).not.to.have.been.called;
  });
});
