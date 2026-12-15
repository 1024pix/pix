import { expect } from 'chai';

import {
  CERTIFICATION_RESULT_STATUSES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import { PrivateCertificate } from '../../../../../../src/certification/results/domain/models/PrivateCertificate.js';
import { ShareableCertificate } from '../../../../../../src/certification/results/domain/models/ShareableCertificate.js';
import { Certificate } from '../../../../../../src/certification/results/domain/models/v3/Certificate.js';
import { CertifiedBadge } from '../../../../../../src/certification/results/domain/read-models/CertifiedBadge.js';
import * as userCertificateRepository from '../../../../../../src/certification/results/infrastructure/repositories/user-certificate-repository.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { type Area } from '../../../../../../src/shared/domain/models/Area.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { buildLearningContent as learningContentBuilder } from '../../../../../tooling/learning-content-builder/index.js';

const certificationDomainBuilder = domainBuilder.certification as {
  results: {
    buildCertificate: (data: Record<string, unknown>) => Certificate;
  };
};
const buildArea = domainBuilder.buildArea as (data: Record<string, unknown>) => Area;
const buildCompetenceTree = domainBuilder.buildCompetenceTree as (data: Record<string, unknown>) => unknown;
const buildCompetenceMark = domainBuilder.buildCompetenceMark as (data: Record<string, unknown>) => unknown;
const buildResultCompetenceTree = domainBuilder.buildResultCompetenceTree as (data: Record<string, unknown>) => unknown;
const buildPrivateCertificate = domainBuilder.buildPrivateCertificate as (
  data: Record<string, unknown>,
) => PrivateCertificate;
const buildShareableCertificate = domainBuilder.buildShareableCertificate as (
  data: Record<string, unknown>,
) => ShareableCertificate;

describe('Certification | Results | Integration | Infrastructure | Repository | User certificate', function () {
  const locale = 'en';
  const competence1 = {
    id: 'recComp1',
    index: '1.1',
    name_i18n: { fr: 'competence 1 en français', en: 'english competence 1 name' },
  };
  const competence2 = {
    id: 'recComp2',
    index: '1.2',
    name_i18n: { fr: 'competence 2 en français', en: 'english competence 2 name' },
  };
  const areaTitle = 'titre test';
  let area: Area;

  beforeEach(function () {
    area = buildArea({
      id: 'recArea1',
      code: '1',
      competences: [
        { ...competence1, name: competence1.name_i18n[locale] },
        { ...competence2, name: competence2.name_i18n[locale] },
      ],
      title: areaTitle,
      frameworkId: 'Pix',
    });
    databaseBuilder.factory.learningContent.build(
      learningContentBuilder.fromAreas([{ ...area, title_i18n: { fr: areaTitle } }]),
    );
  });

  describe('#getPrivateByCertificationCourseId', function () {
    it('returns null when there is no certification result for the certification course', async function () {
      // given
      const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse();
      await databaseBuilder.commit();

      // when
      const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
        certificationCourseId,
        locale,
      });

      // then
      expect(certificate).to.equal(null);
    });

    [
      CERTIFICATION_RESULT_STATUSES.REJECTED,
      CERTIFICATION_RESULT_STATUSES.CANCELLED,
      CERTIFICATION_RESULT_STATUSES.CANCELLED_BY_JURY,
      PENDING_CERTIFICATION_RESULT_STATUS,
    ].forEach((status) => {
      it(`returns null when the certification result is ${status}`, async function () {
        // given
        const certificationCourseId = buildCertificationResultForCourse({ status });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate).to.equal(null);
      });
    });

    context('when the certification is V3', function () {
      it('returns a Certificate built from the certification result', async function () {
        // given
        const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
          version: AlgorithmEngineVersion.V3,
        });
        const certificationResult = databaseBuilder.factory.buildCertificationResult({
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          framework: Frameworks.CORE,
          pixScore: 123,
          reachedMeshIndex: 1,
          competenceMarks: [{ competenceId: competence1.id, level: 4 }],
        });
        databaseBuilder.factory.buildUserCertificationResult({
          certificationResultId: certificationResult.id,
          certificationCourseId,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        const expectedCertificate = certificationDomainBuilder.results.buildCertificate({
          id: certificationCourseId,
          firstName: certificationResult.firstName,
          lastName: certificationResult.lastName,
          birthdate: certificationResult.birthdate,
          birthplace: certificationResult.birthplace,
          certificationCenter: certificationResult.certificationCenter,
          deliveredAt: certificationResult.deliveredAt,
          pixScore: certificationResult.pixScore,
          reachedMeshIndex: certificationResult.reachedMeshIndex,
          verificationCode: certificationResult.verificationCode,
          resultCompetenceTree: buildResultCompetenceTree({
            id: `${certificationCourseId}-${certificationResult.id}`,
            competenceTree: buildCompetenceTree({ areas: [area] }),
            competenceMarks: [
              buildCompetenceMark({
                competenceId: competence1.id,
                competence_code: competence1.index,
                level: 4,
                score: 0,
              }),
            ],
          }),
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          certificationDate: certificationResult.startedAt,
          certificationFramework: Frameworks.CORE,
        });
        expect(certificate).to.be.instanceOf(Certificate);
        expect(certificate).to.deep.equal(expectedCertificate);
      });

      it('returns the acquired CléA badge as complementary certification', async function () {
        // given
        const cleaBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          label: 'CléA Numérique',
          imageUrl: 'https://images.pix.fr/clea.svg',
          stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
          certificateMessage: 'CléA certificate message',
        });
        const certificationCourseId = buildCertificationResultForCourse({
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          framework: Frameworks.CLEA,
          hasAcquiredClea: true,
          cleaBadgeId: cleaBadge.id,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate)
          .to.have.property('acquiredComplementaryCertification')
          .that.deep.equals(
            new CertifiedBadge({
              label: 'CléA Numérique',
              imageUrl: 'https://images.pix.fr/clea.svg',
              stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
              isTemporaryBadge: false,
              message: 'CléA certificate message',
            }),
          );
      });
    });

    [AlgorithmEngineVersion.V1, AlgorithmEngineVersion.V2].forEach((algorithmEngineVersion) => {
      context(`when the certification is V${algorithmEngineVersion}`, function () {
        it('returns a PrivateCertificate built from the certification result', async function () {
          // given
          const userId = databaseBuilder.factory.buildUser().id;
          const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
            version: algorithmEngineVersion,
          });
          const certificationResult = databaseBuilder.factory.buildCertificationResult({
            algorithmEngineVersion,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            framework: Frameworks.CORE,
            pixScore: 51,
            maxReachableLevel: 5,
            reachedMeshIndex: null,
            commentForCandidate: 'Bravo',
            commentByAutoJury: null,
            competenceMarks: [
              { competenceId: competence1.id, level: 4 },
              { competenceId: competence2.id, level: 2 },
            ],
          });
          databaseBuilder.factory.buildUserCertificationResult({
            certificationResultId: certificationResult.id,
            certificationCourseId,
            userId,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          const expectedCertificate = buildPrivateCertificate({
            id: certificationCourseId,
            firstName: certificationResult.firstName,
            lastName: certificationResult.lastName,
            birthdate: certificationResult.birthdate,
            birthplace: certificationResult.birthplace,
            isPublished: true,
            userId,
            certificationCenter: certificationResult.certificationCenter,
            date: certificationResult.startedAt,
            deliveredAt: certificationResult.deliveredAt,
            commentForCandidate: 'Bravo',
            commentByAutoJury: null,
            pixScore: 51,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            certifiedBadgeImages: [],
            resultCompetenceTree: buildResultCompetenceTree({
              id: `${certificationCourseId}-${certificationResult.id}`,
              competenceTree: buildCompetenceTree({ areas: [area] }),
              competenceMarks: [
                buildCompetenceMark({
                  competenceId: competence1.id,
                  competence_code: competence1.index,
                  level: 4,
                  score: 0,
                }),
                buildCompetenceMark({
                  competenceId: competence2.id,
                  competence_code: competence2.index,
                  level: 2,
                  score: 0,
                }),
              ],
            }),
            verificationCode: certificationResult.verificationCode,
            maxReachableLevelOnCertificationDate: 5,
            version: algorithmEngineVersion,
            algorithmEngineVersion,
          });
          expect(certificate).to.be.instanceOf(PrivateCertificate);
          expect(certificate).to.deep.equal(expectedCertificate);
        });

        it('returns a PrivateCertificate with birthCountry as birthplace when there is no birthplace', async function () {
          // given
          const certificationCourseId = buildCertificationResultForCourse({
            algorithmEngineVersion,
            birthplace: null,
            birthCountry: 'FRANCE',
          });
          await databaseBuilder.commit();

          // when
          const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate).to.have.property('birthplace', 'FRANCE');
        });
      });
    });

    context('when the certification is V2 with a complementary certification', function () {
      it('returns the acquired CléA badge as certified badge image', async function () {
        // given
        const cleaBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          label: 'CléA Numérique',
          imageUrl: 'https://images.pix.fr/clea.svg',
          stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
          certificateMessage: 'CléA certificate message',
        });
        const certificationCourseId = buildCertificationResultForCourse({
          algorithmEngineVersion: AlgorithmEngineVersion.V2,
          framework: Frameworks.CLEA,
          hasAcquiredClea: true,
          cleaBadgeId: cleaBadge.id,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate)
          .to.have.property('certifiedBadgeImages')
          .that.deep.equals([
            new CertifiedBadge({
              label: 'CléA Numérique',
              imageUrl: 'https://images.pix.fr/clea.svg',
              stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
              isTemporaryBadge: false,
              message: 'CléA certificate message',
            }),
          ]);
      });

      it('returns the acquired Pix+ badge as certified badge image', async function () {
        // given
        const { id: complementaryCertificationId } = databaseBuilder.factory.buildComplementaryCertification({
          hasExternalJury: false,
        });
        const droitBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          complementaryCertificationId,
          label: 'Pix+ Droit Expert',
          imageUrl: 'https://images.pix.fr/droit.svg',
          stickerUrl: 'https://images.pix.fr/droit-sticker.pdf',
          certificateMessage: 'Droit certificate message',
        });
        const certificationCourseId = buildCertificationResultForCourse({
          algorithmEngineVersion: AlgorithmEngineVersion.V2,
          framework: Frameworks.DROIT,
          v2ComplementaryVoletPixBadgeId: droitBadge.id,
          v2ComplementaryVoletPixAcquired: true,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate)
          .to.have.property('certifiedBadgeImages')
          .that.deep.equals([
            new CertifiedBadge({
              label: 'Pix+ Droit Expert',
              imageUrl: 'https://images.pix.fr/droit.svg',
              stickerUrl: 'https://images.pix.fr/droit-sticker.pdf',
              isTemporaryBadge: false,
              message: 'Droit certificate message',
            }),
          ]);
      });

      context('when the complementary certification is Édu', function () {
        let complementaryCertificationId: number;
        let eduAvanceBadgeId: number;
        let eduInitieBadgeId: number;

        beforeEach(function () {
          complementaryCertificationId = databaseBuilder.factory.buildComplementaryCertification({
            hasExternalJury: true,
          }).id;
          eduAvanceBadgeId = databaseBuilder.factory.buildComplementaryCertificationBadge({
            complementaryCertificationId,
            level: 2,
            label: 'Pix+ Édu Avancé',
            imageUrl: 'https://images.pix.fr/edu-avance.svg',
            stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
            certificateMessage: 'Message avancé',
            temporaryCertificateMessage: 'Message temporaire avancé',
          }).id;
          eduInitieBadgeId = databaseBuilder.factory.buildComplementaryCertificationBadge({
            complementaryCertificationId,
            level: 1,
            label: 'Pix+ Édu Initié',
            imageUrl: 'https://images.pix.fr/edu-initie.svg',
            stickerUrl: 'https://images.pix.fr/edu-initie-sticker.pdf',
            certificateMessage: 'Message initié',
            temporaryCertificateMessage: 'Message temporaire initié',
          }).id;
        });

        it('returns a temporary badge when the external jury has not answered yet', async function () {
          // given
          const certificationCourseId = buildCertificationResultForCourse({
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_1ER_DEGRE,
            v2ComplementaryVoletPixBadgeId: eduAvanceBadgeId,
            v2ComplementaryVoletPixAcquired: true,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate)
            .to.have.property('certifiedBadgeImages')
            .that.deep.equals([
              new CertifiedBadge({
                label: 'Pix+ Édu Avancé',
                imageUrl: 'https://images.pix.fr/edu-avance.svg',
                stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
                isTemporaryBadge: true,
                message: 'Message temporaire avancé',
              }),
            ]);
        });

        it('returns the lowest level badge between both volets when the external volet is acquired', async function () {
          // given
          const certificationCourseId = buildCertificationResultForCourse({
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_1ER_DEGRE,
            v2ComplementaryVoletPixBadgeId: eduAvanceBadgeId,
            v2ComplementaryVoletPixAcquired: true,
            v2EduVoletExterneBadgeId: eduInitieBadgeId,
            v2EduVoletExterneAcquired: true,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate)
            .to.have.property('certifiedBadgeImages')
            .that.deep.equals([
              new CertifiedBadge({
                label: 'Pix+ Édu Initié',
                imageUrl: 'https://images.pix.fr/edu-initie.svg',
                stickerUrl: 'https://images.pix.fr/edu-initie-sticker.pdf',
                isTemporaryBadge: false,
                message: 'Message initié',
              }),
            ]);
        });

        it('returns no badge when the external volet is not acquired', async function () {
          // given
          const certificationCourseId = buildCertificationResultForCourse({
            algorithmEngineVersion: AlgorithmEngineVersion.V2,
            framework: Frameworks.EDU_1ER_DEGRE,
            v2ComplementaryVoletPixBadgeId: eduAvanceBadgeId,
            v2ComplementaryVoletPixAcquired: true,
            v2EduVoletExterneBadgeId: eduInitieBadgeId,
            v2EduVoletExterneAcquired: false,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate).to.have.property('certifiedBadgeImages').that.deep.equals([]);
        });
      });
    });
  });

  describe('#getShareableByVerificationCode', function () {
    it('returns null when no certification result has the verification code', async function () {
      // given
      buildCertificationResultForCourse({ verificationCode: 'P-AAAAAAAA' });
      await databaseBuilder.commit();

      // when
      const certificate = await userCertificateRepository.getShareableByVerificationCode({
        verificationCode: 'P-BBBBBBBB',
        locale,
      });

      // then
      expect(certificate).to.equal(null);
    });

    [
      CERTIFICATION_RESULT_STATUSES.REJECTED,
      CERTIFICATION_RESULT_STATUSES.CANCELLED,
      CERTIFICATION_RESULT_STATUSES.CANCELLED_BY_JURY,
      PENDING_CERTIFICATION_RESULT_STATUS,
    ].forEach((status) => {
      it(`returns null when the certification result is ${status}`, async function () {
        // given
        buildCertificationResultForCourse({ status, verificationCode: 'P-AAAAAAAA' });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getShareableByVerificationCode({
          verificationCode: 'P-AAAAAAAA',
          locale,
        });

        // then
        expect(certificate).to.equal(null);
      });
    });

    context('when the certification is V3', function () {
      it('returns a Certificate built from the certification result', async function () {
        // given
        const cleaBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          label: 'CléA Numérique',
          imageUrl: 'https://images.pix.fr/clea.svg',
          stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
          certificateMessage: 'CléA certificate message',
        });
        const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
          version: AlgorithmEngineVersion.V3,
        });
        const certificationResult = databaseBuilder.factory.buildCertificationResult({
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          framework: Frameworks.CLEA,
          verificationCode: 'P-AAAAAAAA',
          pixScore: 123,
          reachedMeshIndex: 1,
          hasAcquiredClea: true,
          cleaBadgeId: cleaBadge.id,
          competenceMarks: [{ competenceId: competence1.id, level: 4 }],
        });
        databaseBuilder.factory.buildUserCertificationResult({
          certificationResultId: certificationResult.id,
          certificationCourseId,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await userCertificateRepository.getShareableByVerificationCode({
          verificationCode: 'P-AAAAAAAA',
          locale,
        });

        // then
        const expectedCertificate = certificationDomainBuilder.results.buildCertificate({
          id: certificationCourseId,
          firstName: certificationResult.firstName,
          lastName: certificationResult.lastName,
          birthdate: certificationResult.birthdate,
          birthplace: certificationResult.birthplace,
          certificationCenter: certificationResult.certificationCenter,
          deliveredAt: certificationResult.deliveredAt,
          pixScore: 123,
          reachedMeshIndex: 1,
          verificationCode: 'P-AAAAAAAA',
          resultCompetenceTree: buildResultCompetenceTree({
            id: `${certificationCourseId}-${certificationResult.id}`,
            competenceTree: buildCompetenceTree({ areas: [area] }),
            competenceMarks: [
              buildCompetenceMark({
                competenceId: competence1.id,
                competence_code: competence1.index,
                level: 4,
                score: 0,
              }),
            ],
          }),
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          certificationDate: certificationResult.startedAt,
          certificationFramework: Frameworks.CLEA,
          acquiredComplementaryCertification: new CertifiedBadge({
            label: 'CléA Numérique',
            imageUrl: 'https://images.pix.fr/clea.svg',
            stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
            isTemporaryBadge: false,
            message: 'CléA certificate message',
          }),
        });
        expect(certificate).to.be.instanceOf(Certificate);
        expect(certificate).to.deep.equal(expectedCertificate);
      });
    });

    [AlgorithmEngineVersion.V1, AlgorithmEngineVersion.V2].forEach((algorithmEngineVersion) => {
      context(`when the certification is V${algorithmEngineVersion}`, function () {
        it('returns a ShareableCertificate built from the certification result', async function () {
          // given
          const userId = databaseBuilder.factory.buildUser().id;
          const { id: complementaryCertificationId } = databaseBuilder.factory.buildComplementaryCertification({
            hasExternalJury: false,
          });
          const droitBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
            complementaryCertificationId,
            label: 'Pix+ Droit Expert',
            imageUrl: 'https://images.pix.fr/droit.svg',
            stickerUrl: 'https://images.pix.fr/droit-sticker.pdf',
            certificateMessage: 'Droit certificate message',
          });
          const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
            version: algorithmEngineVersion,
          });
          const certificationResult = databaseBuilder.factory.buildCertificationResult({
            algorithmEngineVersion,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            framework: Frameworks.DROIT,
            verificationCode: 'P-AAAAAAAA',
            pixScore: 51,
            maxReachableLevel: 5,
            reachedMeshIndex: null,
            v2ComplementaryVoletPixBadgeId: droitBadge.id,
            v2ComplementaryVoletPixAcquired: true,
            competenceMarks: [{ competenceId: competence1.id, level: 4 }],
          });
          databaseBuilder.factory.buildUserCertificationResult({
            certificationResultId: certificationResult.id,
            certificationCourseId,
            userId,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await userCertificateRepository.getShareableByVerificationCode({
            verificationCode: 'P-AAAAAAAA',
            locale,
          });

          // then
          const expectedCertificate = buildShareableCertificate({
            id: certificationCourseId,
            firstName: certificationResult.firstName,
            lastName: certificationResult.lastName,
            birthdate: certificationResult.birthdate,
            birthplace: certificationResult.birthplace,
            isPublished: true,
            userId,
            certificationCenter: certificationResult.certificationCenter,
            date: certificationResult.startedAt,
            deliveredAt: certificationResult.deliveredAt,
            pixScore: 51,
            maxReachableLevelOnCertificationDate: 5,
            certifiedBadgeImages: [
              new CertifiedBadge({
                label: 'Pix+ Droit Expert',
                imageUrl: 'https://images.pix.fr/droit.svg',
                stickerUrl: 'https://images.pix.fr/droit-sticker.pdf',
                isTemporaryBadge: false,
                message: 'Droit certificate message',
              }),
            ],
            resultCompetenceTree: buildResultCompetenceTree({
              id: `${certificationCourseId}-${certificationResult.id}`,
              competenceTree: buildCompetenceTree({ areas: [area] }),
              competenceMarks: [
                buildCompetenceMark({
                  competenceId: competence1.id,
                  competence_code: competence1.index,
                  level: 4,
                  score: 0,
                }),
              ],
            }),
            version: algorithmEngineVersion,
          });
          expect(certificate).to.be.instanceOf(ShareableCertificate);
          expect(certificate).to.deep.equal(expectedCertificate);
        });
      });
    });
  });
});

function buildCertificationResultForCourse({
  algorithmEngineVersion = AlgorithmEngineVersion.V3,
  status = CERTIFICATION_RESULT_STATUSES.VALIDATED,
  ...certificationResultData
}: { algorithmEngineVersion?: number; status?: string } & Record<string, unknown>): number {
  const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
    version: algorithmEngineVersion,
  });
  const certificationResult = databaseBuilder.factory.buildCertificationResult({
    algorithmEngineVersion,
    status,
    ...certificationResultData,
  });
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResult.id,
    certificationCourseId,
  });
  return certificationCourseId;
}
