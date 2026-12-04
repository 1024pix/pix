import { expect } from 'chai';

import { CertificationAttestation } from '../../../../../../src/certification/results/domain/models/CertificationAttestation.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Domain | Models | CertificationAttestation', function () {
  context('#constructor', function () {
    context('when there is a birthplace', function () {
      it('uses birthplace', function () {
        // when
        const certificationAttestation = new CertificationAttestation({
          birthplace: 'Paris',
          birthCountry: 'FRANCE',
          version: AlgorithmEngineVersion.V2,
        });

        // then
        expect(certificationAttestation.birthplace).to.equal('Paris');
      });
    });

    context('when there is no initial birthplace', function () {
      it('uses birthCountry as birthplace', function () {
        // when
        const certificationAttestation = new CertificationAttestation({
          birthplace: null,
          birthCountry: 'FRANCE',
          version: AlgorithmEngineVersion.V2,
        });

        // then
        expect(certificationAttestation.birthplace).to.equal('FRANCE');
      });
    });
  });

  context('#setResultCompetenceTree', function () {
    it('should set the resultCompetenceTree on CertificationAttestation model', function () {
      // given
      const resultCompetenceTree = domainBuilder.buildResultCompetenceTree({ id: 'someId' });
      const certificationAttestation = domainBuilder.buildCertificationAttestation({
        version: AlgorithmEngineVersion.V2,
      });

      // when
      certificationAttestation.setResultCompetenceTree(resultCompetenceTree);

      // expect
      expect(certificationAttestation.resultCompetenceTree).to.deep.equal(resultCompetenceTree);
    });
  });

  context('#hasAcquiredAnyComplementaryCertifications', function () {
    it('should return true if certified badge for attestation is not empty', function () {
      // given
      const certificationAttestation = domainBuilder.buildCertificationAttestation({
        version: AlgorithmEngineVersion.V2,
        certifiedBadges: [{ stickerUrl: 'https://images.pix.fr/stickers/test.pdf', message: null }],
      });

      // when
      const hasAcquiredAnyComplementaryCertifications =
        certificationAttestation.hasAcquiredAnyComplementaryCertifications();

      // expect
      expect(hasAcquiredAnyComplementaryCertifications).to.be.true;
    });

    it('should return false if certified badge images for attestation is empty', function () {
      // given
      const certificationAttestation = domainBuilder.buildCertificationAttestation({
        version: AlgorithmEngineVersion.V2,
        certifiedBadges: [],
      });

      // when
      const hasAcquiredAnyComplementaryCertifications =
        certificationAttestation.hasAcquiredAnyComplementaryCertifications();

      // expect
      expect(hasAcquiredAnyComplementaryCertifications).to.be.false;
    });
  });
});
