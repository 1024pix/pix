import { expect } from 'chai';

import {
  CERTIFICATION_RESULT_STATUSES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import {
  CERTIFICATE_STATUSES,
  CERTIFICATE_TYPES,
  CertificateSummary,
  EXTRA_CERTIFICATE_STATUSES,
} from '../../../../../../src/certification/results/domain/models/CertificateSummary.js';
import { PIX_PLUS_EDU_EXTERNAL_LEVELS } from '../../../../../../src/certification/shared/domain/constants/mesh-configuration.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import {
  JuryComment,
  JuryCommentContexts,
} from '../../../../../../src/certification/shared/domain/models/JuryComment.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Results | Unit | Domain | Models | CertificateSummary', function () {
  context('#static buildFrom', function () {
    const startedAt = new Date();
    const baseData = {
      certificationCourseId: 123,
      verificationCode: 'some verification code',
      startedAt,
      framework: Frameworks.CORE,
      certificationCenter: 'some certification center',
      pixScore: 123,
      commentForCandidate: 'some comment for candidate',
      commentByAutoJury: 'some comment for auto jury',
      algorithmEngineVersion: AlgorithmEngineVersion.V3,
      reachedMeshIndex: 1,
    };
    const baseExpectedData = {
      id: 123,
      verificationCode: 'some verification code',
      certificationStartedAt: startedAt,
      certificationFramework: Frameworks.CORE,
      certificationCenterName: 'some certification center',
      pixScore: 123,
      juryComment: new JuryComment({
        commentByAutoJury: 'some comment for auto jury',
        fallbackComment: 'some comment for candidate',
        context: JuryCommentContexts.CANDIDATE,
      }),
    };

    context('status computation', function () {
      context('when certification is waiting for results', function () {
        it('should set the status of the certificate as WAITING_FOR_RESULTS and reachedMeshLevel to null', function () {
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            status: PENDING_CERTIFICATION_RESULT_STATUS,
          });

          const expectedCertificateSummary = domainBuilder.certification.results.buildCertificateSummary({
            ...baseExpectedData,
            status: CERTIFICATE_STATUSES.WAITING_FOR_RESULTS,
            extraCertificationStatus: null,
            certificateType: CERTIFICATE_TYPES.CERTIFICATE,
            reachedMeshLevel: null,
          });

          expect(actualCertificateSummary).to.deepEqualInstance(expectedCertificateSummary);
        });
      });

      context('when certification is published', function () {
        [
          {
            status: CERTIFICATION_RESULT_STATUSES.REJECTED,
            expectedStatus: CERTIFICATE_STATUSES.REJECTED,
            extraStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
            expectedReachedMeshLevel: null,
          },
          {
            status: CERTIFICATION_RESULT_STATUSES.CANCELLED,
            expectedStatus: CERTIFICATE_STATUSES.CANCELLED,
            extraStatus: null,
            expectedReachedMeshLevel: 'LEVEL_BEGINNER_1',
          },
          {
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            expectedStatus: CERTIFICATE_STATUSES.VALIDATED,
            extraStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
            expectedReachedMeshLevel: 'LEVEL_BEGINNER_1',
          },
          {
            status: CERTIFICATION_RESULT_STATUSES.CANCELLED_BY_JURY,
            expectedStatus: CERTIFICATE_STATUSES.CANCELLED_BY_JURY,
            extraStatus: null,
            expectedReachedMeshLevel: 'LEVEL_BEGINNER_1',
          },
        ].forEach(({ status, expectedStatus, extraStatus, expectedReachedMeshLevel }) => {
          it(`should set the status of the certificate as ${expectedStatus} when certification result status is ${status}`, function () {
            const actualCertificateSummary = CertificateSummary.buildFrom({
              ...baseData,
              framework: Frameworks.CLEA,
              status,
              hasAcquiredClea: true,
            });

            const expectedCertificateSummary = domainBuilder.certification.results.buildCertificateSummary({
              ...baseExpectedData,
              certificationFramework: Frameworks.CLEA,
              status: expectedStatus,
              certificateType: CERTIFICATE_TYPES.CERTIFICATE,
              extraCertificationStatus: extraStatus,
              reachedMeshLevel: expectedReachedMeshLevel,
            });

            expect(actualCertificateSummary).to.deepEqualInstance(expectedCertificateSummary);
          });
        });
      });
    });

    context('extra status computation', function () {
      context('when certification is waiting for results', function () {
        [true, false, null].forEach((hasAcquiredClea) => {
          it(`should set the extra certification status of the certificate to null when "hasAcquiredClea" is ${hasAcquiredClea}`, function () {
            const actualCertificateSummary = CertificateSummary.buildFrom({
              ...baseData,
              framework: Frameworks.CLEA,
              hasAcquiredClea,
              status: PENDING_CERTIFICATION_RESULT_STATUS,
            });

            const expectedCertificateSummary = domainBuilder.certification.results.buildCertificateSummary({
              ...baseExpectedData,
              certificationFramework: Frameworks.CLEA,
              status: CERTIFICATE_STATUSES.WAITING_FOR_RESULTS,
              extraCertificationStatus: null,
              certificateType: CERTIFICATE_TYPES.CERTIFICATE,
              reachedMeshLevel: null,
            });

            expect(actualCertificateSummary).to.deepEqualInstance(expectedCertificateSummary);
          });
        });
      });

      context('when certification is published', function () {
        [
          {
            case: 'V3 CLEA acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            framework: Frameworks.CLEA,
            columns: { hasAcquiredClea: true },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
          },
          {
            case: 'V3 CLEA not acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            framework: Frameworks.CLEA,
            columns: { hasAcquiredClea: false },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED,
          },
          {
            case: 'V3 CORE',
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            framework: Frameworks.CORE,
            columns: {},
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
          },
          {
            case: 'V3 Pix+ EDU',
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            framework: Frameworks.EDU_2ND_DEGRE,
            columns: { v2ComplementaryVoletPixAcquired: true },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
          },
          {
            case: 'V1',
            algorithmEngineVersion: AlgorithmEngineVersion.V1,
            framework: Frameworks.CORE,
            columns: {},
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
          },
          {
            case: 'V2 CORE',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.CORE,
            columns: {},
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
          },
          {
            case: 'V2 CLEA acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.CLEA,
            columns: { hasAcquiredClea: true },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
          },
          {
            case: 'V2 CLEA not acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.CLEA,
            columns: { hasAcquiredClea: false },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED,
          },
          {
            case: 'V2 Pix+ DROIT acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.DROIT,
            columns: { v2ComplementaryVoletPixAcquired: true },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
          },
          {
            case: 'V2 Pix+ PRO_SANTE not acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.PRO_SANTE,
            columns: { v2ComplementaryVoletPixAcquired: false },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED,
          },
          {
            case: 'V2 Pix+ EDU with both parts acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_1ER_DEGRE,
            columns: { v2ComplementaryVoletPixAcquired: true, v2EduVoletExterneAcquired: true },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
          },
          {
            case: 'V2 Pix+ EDU without external jury result yet',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_CPE,
            columns: { v2ComplementaryVoletPixAcquired: true, v2EduVoletExterneAcquired: null },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
          },
          {
            case: 'V2 Pix+ EDU with external part not acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_2ND_DEGRE,
            columns: { v2ComplementaryVoletPixAcquired: true, v2EduVoletExterneAcquired: false },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED,
          },
          {
            case: 'V2 Pix+ EDU with Pix part not acquired',
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_2ND_DEGRE,
            columns: { v2ComplementaryVoletPixAcquired: false, v2EduVoletExterneAcquired: true },
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED,
          },
        ].forEach(({ case: caseName, algorithmEngineVersion, framework, columns, extraCertificationStatus }) => {
          it(`should set the extra certification status to ${extraCertificationStatus} for a ${caseName} certification`, function () {
            // when
            const actualCertificateSummary = CertificateSummary.buildFrom({
              ...baseData,
              algorithmEngineVersion,
              framework,
              status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
              ...columns,
            });

            // then
            expect(actualCertificateSummary.extraCertificationStatus).to.equal(extraCertificationStatus);
          });
        });
      });
    });

    context('reachedMeshLevel computation', function () {
      context('when certification is V3 and rejected', function () {
        it('should set reachedMeshLevel to null', function () {
          // when
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            status: CERTIFICATION_RESULT_STATUSES.REJECTED,
            reachedMeshIndex: 0,
          });

          // then
          expect(actualCertificateSummary.reachedMeshLevel).to.be.null;
        });
      });

      context('when certification is V3 and not rejected', function () {
        it('should convert reachedMeshIndex to the corresponding level key', function () {
          // when
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            reachedMeshIndex: 0,
          });

          // then
          expect(actualCertificateSummary.reachedMeshLevel).to.equal('LEVEL_PRE_BEGINNER');
        });
      });

      context('when certification is not V3', function () {
        it('should convert reachedMeshIndex to the corresponding level key regardless of status', function () {
          // when
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            status: CERTIFICATION_RESULT_STATUSES.REJECTED,
            reachedMeshIndex: 3,
          });

          // then
          expect(actualCertificateSummary.reachedMeshLevel).to.equal('LEVEL_INDEPENDENT_3');
        });
      });

      context('when certification is Pix+ EDU and waiting for results', function () {
        it('should set reachedMeshLevel to null and status to WAITING_FOR_RESULTS regardless of the external jury result', function () {
          // when
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            framework: Frameworks.EDU_2ND_DEGRE,
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            status: PENDING_CERTIFICATION_RESULT_STATUS,
            reachedMeshIndex: 0,
            v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.ADVANCED,
          });

          // then
          expect(actualCertificateSummary.reachedMeshLevel).to.be.null;
          expect(actualCertificateSummary.status).to.equal(CERTIFICATE_STATUSES.WAITING_FOR_RESULTS);
        });
      });

      context('when certification is Pix+ V3 EDU with an external jury result', function () {
        it('should pass v3EduExternalJuryResult through to CertificateMeshLevel', function () {
          // when
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            framework: Frameworks.EDU_2ND_DEGRE,
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            reachedMeshIndex: 0,
            v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.ADVANCED,
          });

          // then
          expect(actualCertificateSummary.reachedMeshLevel).to.equal('LEVEL_ADVANCED');
        });
      });
    });

    context('certificate type computation', function () {
      [
        {
          algorithmEngineVersion: AlgorithmEngineVersion.V1,
          certificateType: CERTIFICATE_TYPES.ATTESTATION,
        },
        {
          algorithmEngineVersion: AlgorithmEngineVersion.V2,
          certificateType: CERTIFICATE_TYPES.ATTESTATION,
        },
        {
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          certificateType: CERTIFICATE_TYPES.CERTIFICATE,
        },
      ].forEach(({ algorithmEngineVersion, certificateType }) => {
        it(`should be a certificate of type ${certificateType} when algorithmEngineVersion is ${algorithmEngineVersion}`, function () {
          const actualCertificateSummary = CertificateSummary.buildFrom({
            ...baseData,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            algorithmEngineVersion,
          });

          const expectedCertificateSummary = domainBuilder.certification.results.buildCertificateSummary({
            ...baseExpectedData,
            status: CERTIFICATE_STATUSES.VALIDATED,
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
            certificateType,
            reachedMeshLevel: 'LEVEL_BEGINNER_1',
          });

          expect(actualCertificateSummary).to.deepEqualInstance(expectedCertificateSummary);
        });
      });
    });
  });
});
