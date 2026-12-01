import { expect } from 'chai';
import sinon from 'sinon';

import { detachOrganizationLearnersFromCertificationResults } from '../../../../../../src/certification/results/domain/usecases/detach-organization-learners-from-certification-results.ts';

describe('Certification | Results | Unit | Domain | UseCases | detach-organization-learners-from-certification-results', function () {
  it('removes the link between the organization learners and their certification results', async function () {
    // given
    const organizationLearnerIds = [12, 34];
    const newCertificationResultRepository = { detachOrganizationLearners: sinon.stub().resolves() };

    // when
    await detachOrganizationLearnersFromCertificationResults({
      organizationLearnerIds,
      newCertificationResultRepository,
    });

    // then
    expect(newCertificationResultRepository.detachOrganizationLearners).to.have.been.calledOnceWithExactly(
      organizationLearnerIds,
    );
  });
});
