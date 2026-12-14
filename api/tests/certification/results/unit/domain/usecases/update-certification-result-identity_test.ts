import sinon from 'sinon';

import { updateCertificationResultIdentity } from '../../../../../../src/certification/results/domain/usecases/update-certification-result-identity.ts';

describe('Certification | Results | Unit | Domain | UseCases | update-certification-result-identity', function () {
  it('updates the identity of the certification result of the certification course', async function () {
    // given
    const certificationCourseId = 123;
    const identity = {
      firstName: 'Maurice',
      lastName: 'Dupont',
      birthdate: '2000-01-01',
      sex: 'M',
      birthplace: 'PARIS 15',
      birthCountry: 'FRANCE',
      birthPostalCode: '75015',
      birthINSEECode: null,
    };
    const newCertificationResultRepository = {
      updateIdentityByCertificationCourseId: sinon.stub().resolves(),
    };

    // when
    await updateCertificationResultIdentity({ certificationCourseId, identity, newCertificationResultRepository });

    // then
    sinon.assert.calledOnceWithExactly(newCertificationResultRepository.updateIdentityByCertificationCourseId, {
      certificationCourseId,
      identity,
    });
  });
});
