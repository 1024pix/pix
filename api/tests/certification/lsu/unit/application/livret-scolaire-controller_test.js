import { expect } from 'chai';
import sinon from 'sinon';

import { livretScolaireController } from '../../../../../src/certification/lsu/application/livret-scolaire-controller.js';
import { usecases } from '../../../../../src/certification/lsu/domain/usecases/index.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | LSU | Unit | Application | livret-scolaire-controller', function () {
  describe('#getCertificationsByOrganizationUAI', function () {
    it('should return a serialized shareable certifications results for Livret Scolaire given by the UAI', async function () {
      // given
      const request = { params: { uai: 'uai' } };
      const certifications = Symbol('certifications');
      sinon.stub(usecases, 'getCertificationsResultsForLivretScolaire');
      usecases.getCertificationsResultsForLivretScolaire.withArgs({ uai: 'uai' }).resolves(certifications);

      const dependencies = {
        certificationsResultsForLivretScolaireSerializer: {
          serialize: sinon.stub(),
        },
      };
      const serializedCertifications = Symbol('serializedCertifications');
      dependencies.certificationsResultsForLivretScolaireSerializer.serialize
        .withArgs(certifications)
        .returns(serializedCertifications);

      // when
      const response = await livretScolaireController.getCertificationsByOrganizationUAI(request, hFake, dependencies);

      // then
      expect(response).to.deep.equal(serializedCertifications);
    });
  });
});
