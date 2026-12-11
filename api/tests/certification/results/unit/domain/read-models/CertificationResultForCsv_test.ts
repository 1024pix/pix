import { expect } from 'chai';

import { CERTIFICATION_RESULT_STATUSES } from '../../../../../../src/certification/results/domain/constants.ts';
import { CertificationResultForCsv } from '../../../../../../src/certification/results/domain/read-models/CertificationResultForCsv.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';

describe('Certification | Results | Unit | Domain | Read-models | CertificationResultForCsv', function () {
  describe('#constructor', function () {
    const commonData = {
      certificationId: 123,
      algorithmEngineVersion: AlgorithmEngineVersion.V3,
      firstName: 'Jean',
      lastName: 'Bon',
      birthdate: '2000-03-20',
      birthCountry: 'FRANCE',
      externalId: null,
      framework: Frameworks.CORE,
      status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
      reachedMeshIndex: 2,
      pixScore: 250,
      competenceMarks: [],
      hasAcquiredClea: null,
      v2ComplementaryCertification: null,
      commentForOrganization: null,
      commentByAutoJury: null,
      sessionId: 456,
      certificationCenter: 'Centre des fruits et légumes',
      startedAt: new Date('2026-01-01'),
    };

    describe('birthplace case', function () {
      context('when there is a birthplace', function () {
        it('uses birthplace', function () {
          // when
          const certificationResult = new CertificationResultForCsv({ ...commonData, birthplace: 'Paris' });

          // then
          expect(certificationResult.birthplace).to.equal('Paris');
        });
      });

      context('when there is no birthplace', function () {
        it('uses birthCountry as birthplace', function () {
          // when
          const certificationResult = new CertificationResultForCsv({ ...commonData, birthplace: null });

          // then
          expect(certificationResult.birthplace).to.equal('FRANCE');
        });
      });
    });
  });
});
