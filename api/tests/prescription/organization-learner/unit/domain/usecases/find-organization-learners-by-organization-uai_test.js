import { expect } from 'chai';
import sinon from 'sinon';

import { findOrganizationLearnersByOrganizationUAI } from '../../../../../../src/prescription/organization-learner/domain/usecases/find-organization-learners-by-organization-uai.js';

describe('Unit | UseCase | find-organization-learners-by-organization-uai', function () {
  it('returns the organization learners of the organizations with the given UAI', async function () {
    // given
    const uai = '0123456A';
    const learners = [Symbol('learner1'), Symbol('learner2')];
    const organizationLearnerRepository = { findByOrganizationUAI: sinon.stub() };
    organizationLearnerRepository.findByOrganizationUAI.withArgs({ uai }).resolves(learners);

    // when
    const result = await findOrganizationLearnersByOrganizationUAI({ uai, organizationLearnerRepository });

    // then
    expect(result).to.equal(learners);
  });
});
