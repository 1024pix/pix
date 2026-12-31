import { expect } from 'chai';

import { mapCertificabilityByLabel } from '../../../../../src/prescription/shared/application/helpers.ts';

describe('Unit | Application | helpers', function () {
  it('return empty while certificabilityFilter unexisting', function () {
    // given
    const certificabilityFilter = 'toto';

    // when
    const result = mapCertificabilityByLabel(certificabilityFilter);

    // then
    expect(result).to.deep.equal([]);
  });

  it('map the certificability eligible value', function () {
    // given
    const certificabilityFilter = 'eligible';

    // when
    const result = mapCertificabilityByLabel(certificabilityFilter);

    // then
    expect(result).to.deep.equal([true]);
  });

  it('map the certificability non-eligible value', function () {
    // given
    const certificabilityFilter = 'non-eligible';

    // when
    const result = mapCertificabilityByLabel(certificabilityFilter);

    // then
    expect(result).to.deep.equal([false]);
  });

  it('map the certificability not-available value', function () {
    // given
    const certificabilityFilter = 'not-available';

    // when
    const result = mapCertificabilityByLabel(certificabilityFilter);

    // then
    expect(result).to.deep.equal([null]);
  });

  it('map multiple certificability values', function () {
    // given
    const certificabilityFilter = ['not-available', 'eligible'];

    // when
    const result = mapCertificabilityByLabel(certificabilityFilter);

    // then
    expect(result).to.deep.equal([null, true]);
  });
});
