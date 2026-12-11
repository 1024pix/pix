import { expect } from 'chai';
import sinon from 'sinon';

import { usecases } from '../../../../../src/organizational-entities/domain/usecases/index.js';

describe('Unit | UseCases | find-active-organizations-by-external-ids', function () {
  it('should return active organizations matching given external ids', async function () {
    // given
    const externalIds = Symbol('externalIds');
    const organizations = Symbol('organizations');
    const organizationRepository = {
      findActiveOrganizationsByExternalIds: sinon.stub(),
    };

    organizationRepository.findActiveOrganizationsByExternalIds.resolves(organizations);

    // when
    const result = await usecases.findActiveOrganizationsByExternalIds({ externalIds, organizationRepository });

    // then
    expect(result).equal(organizations);
    expect(organizationRepository.findActiveOrganizationsByExternalIds).calledOnceWithExactly(externalIds);
  });
});
