import { expect } from 'chai';
import sinon from 'sinon';

import { validateSimulatorConfiguration } from '../../../../../../src/certification/evaluation/domain/usecases/validate-simulator-configuration.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

describe('Unit | Domain | Usecases | validate-simulator-configuration', function () {
  it('should validate the settings applied over the version configuration', async function () {
    // given
    const version = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({
        scope: SCOPES.CORE,
        id: 12,
        challengesConfiguration: {
          maximumAssessmentLength: 32,
          challengesBetweenSameCompetence: 2,
          limitToOneQuestionPerTube: true,
          enablePassageByAllCompetences: true,
          variationPercent: 0.5,
          defaultCandidateCapacity: -3,
          defaultProbabilityToPickChallenge: 51,
        },
      })
      .build();
    const versionApi = { getById: sinon.stub().withArgs({ id: 12 }).resolves(version) };

    // when
    const validation = await validateSimulatorConfiguration({
      versionId: 12,
      challengesConfiguration: { maximumAssessmentLength: 20 },
      versionApi,
    });

    // then
    expect(validation.isValid).to.be.true;
    expect(validation.challengesConfiguration).to.include({ maximumAssessmentLength: 20, variationPercent: 0.5 });
  });

  it('should throw a NotFoundError when the version does not exist', async function () {
    // given
    const versionApi = { getById: sinon.stub().resolves(null) };

    // when
    const error = await catchErr(validateSimulatorConfiguration)({ versionId: 404, versionApi });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
  });
});
