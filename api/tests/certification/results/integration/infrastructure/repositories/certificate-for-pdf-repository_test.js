import { expect } from 'chai';

import {
  CERTIFICATION_RESULT_STATUSES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import { CertifiedBadge } from '../../../../../../src/certification/results/domain/read-models/CertifiedBadge.js';
import * as certificateForPdfRepository from '../../../../../../src/certification/results/infrastructure/repositories/certificate-for-pdf-repository.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { buildLearningContent as learningContentBuilder } from '../../../../../tooling/learning-content-builder/index.js';

describe('Certification | Results | Integration | Infrastructure | Repository | Certificate For Pdf', function () {
  describe('#getByCertificationCourseId', function () {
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
    let area;

    beforeEach(function () {
      area = domainBuilder.buildArea({
        id: 'recArea1',
        code: '1',
        competences: [
          { ...competence1, name: competence1.name_i18n[locale] },
          { ...competence2, name: competence2.name_i18n[locale] },
        ],
        title: 'titre test',
        frameworkId: 'Pix',
      });
      databaseBuilder.factory.learningContent.build(
        learningContentBuilder.fromAreas([{ ...area, title_i18n: { fr: area.title } }]),
      );
    });

    it('returns null when there is no certification result for the certification course', async function () {
      // given
      const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse();
      await databaseBuilder.commit();

      // when
      const certificate = await certificateForPdfRepository.getByCertificationCourseId({
        certificationCourseId,
        locale,
      });

      // then
      expect(certificate).to.be.null;
    });

    [
      CERTIFICATION_RESULT_STATUSES.REJECTED,
      CERTIFICATION_RESULT_STATUSES.CANCELLED,
      CERTIFICATION_RESULT_STATUSES.CANCELLED_BY_JURY,
      PENDING_CERTIFICATION_RESULT_STATUS,
    ].forEach((status) => {
      it(`returns null when the certification result is ${status}`, async function () {
        // given
        const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse();
        const certificationResult = databaseBuilder.factory.buildCertificationResult({ status });
        databaseBuilder.factory.buildUserCertificationResult({
          certificationResultId: certificationResult.id,
          certificationCourseId,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate).to.be.null;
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
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        const expectedCertificate = domainBuilder.certification.results.buildCertificate({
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
          resultCompetenceTree: domainBuilder.buildResultCompetenceTree({
            id: `${certificationCourseId}-${certificationResult.id}`,
            competenceTree: domainBuilder.buildCompetenceTree({ areas: [area] }),
            competenceMarks: [
              domainBuilder.buildCompetenceMark({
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
        expect(certificate).to.deepEqualInstance(expectedCertificate);
      });

      it('returns the acquired CléA badge as complementary certification', async function () {
        // given
        const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
          version: AlgorithmEngineVersion.V3,
          framework: Frameworks.CLEA,
        });
        const cleaBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          label: 'CléA Numérique',
          imageUrl: 'https://images.pix.fr/clea.svg',
          stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
          certificateMessage: 'CléA certificate message',
        });
        const certificationResult = databaseBuilder.factory.buildCertificationResult({
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          framework: Frameworks.CLEA,
          hasAcquiredClea: true,
          cleaBadgeId: cleaBadge.id,
        });
        databaseBuilder.factory.buildUserCertificationResult({
          certificationResultId: certificationResult.id,
          certificationCourseId,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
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
        it('returns a CertificationAttestation built from the certification result', async function () {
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
          const certificate = await certificateForPdfRepository.getByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          const expectedCertificate = domainBuilder.buildCertificationAttestation({
            id: certificationCourseId,
            firstName: certificationResult.firstName,
            lastName: certificationResult.lastName,
            birthdate: certificationResult.birthdate,
            birthplace: certificationResult.birthplace,
            isPublished: true,
            userId,
            date: certificationResult.startedAt,
            deliveredAt: certificationResult.deliveredAt,
            certificationCenter: certificationResult.certificationCenter,
            pixScore: 51,
            maxReachableLevelOnCertificationDate: 5,
            verificationCode: certificationResult.verificationCode,
            certifiedBadges: [],
            resultCompetenceTree: domainBuilder.buildResultCompetenceTree({
              id: `${certificationCourseId}-${certificationResult.id}`,
              competenceTree: domainBuilder.buildCompetenceTree({ areas: [area] }),
              competenceMarks: [
                domainBuilder.buildCompetenceMark({
                  competenceId: competence1.id,
                  competence_code: competence1.index,
                  level: 4,
                  score: 0,
                }),
                domainBuilder.buildCompetenceMark({
                  competenceId: competence2.id,
                  competence_code: competence2.index,
                  level: 2,
                  score: 0,
                }),
              ],
            }),
            version: algorithmEngineVersion,
          });
          expect(certificate).to.deepEqualInstance(expectedCertificate);
        });

        it('returns a CertificationAttestation with birthCountry as birthplace when there is no birthplace', async function () {
          // given
          const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
            version: algorithmEngineVersion,
          });
          const certificationResult = databaseBuilder.factory.buildCertificationResult({
            algorithmEngineVersion,
            status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
            birthplace: null,
            birthCountry: 'FRANCE',
          });
          databaseBuilder.factory.buildUserCertificationResult({
            certificationResultId: certificationResult.id,
            certificationCourseId,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await certificateForPdfRepository.getByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate).to.have.property('birthplace', 'FRANCE');
        });
      });
    });

    context('when the certification is V2 with a complementary certification', function () {
      it('returns the acquired CléA badge as certified badge', async function () {
        // given
        const cleaBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          label: 'CléA Numérique',
          imageUrl: 'https://images.pix.fr/clea.svg',
          stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
          certificateMessage: 'CléA certificate message',
        });
        const certificationCourseId = buildV2CertificationResult({
          framework: Frameworks.CLEA,
          hasAcquiredClea: true,
          cleaBadgeId: cleaBadge.id,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate.certifiedBadges).to.deep.equal([
          new CertifiedBadge({
            label: 'CléA Numérique',
            imageUrl: 'https://images.pix.fr/clea.svg',
            stickerUrl: 'https://images.pix.fr/clea-sticker.pdf',
            isTemporaryBadge: false,
            message: 'CléA certificate message',
          }),
        ]);
      });

      it('returns no certified badge when CléA is not acquired', async function () {
        // given
        const cleaBadge = databaseBuilder.factory.buildComplementaryCertificationBadge();
        const certificationCourseId = buildV2CertificationResult({
          framework: Frameworks.CLEA,
          hasAcquiredClea: false,
          cleaBadgeId: cleaBadge.id,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate.certifiedBadges).to.deep.equal([]);
      });

      it('returns the acquired Pix+ badge as certified badge', async function () {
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
        const certificationCourseId = buildV2CertificationResult({
          framework: Frameworks.DROIT,
          v2ComplementaryVoletPixBadgeId: droitBadge.id,
          v2ComplementaryVoletPixAcquired: true,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate.certifiedBadges).to.deep.equal([
          new CertifiedBadge({
            label: 'Pix+ Droit Expert',
            imageUrl: 'https://images.pix.fr/droit.svg',
            stickerUrl: 'https://images.pix.fr/droit-sticker.pdf',
            isTemporaryBadge: false,
            message: 'Droit certificate message',
          }),
        ]);
      });

      it('returns no certified badge when the Pix+ badge is not acquired', async function () {
        // given
        const { id: complementaryCertificationId } = databaseBuilder.factory.buildComplementaryCertification({
          hasExternalJury: false,
        });
        const droitBadge = databaseBuilder.factory.buildComplementaryCertificationBadge({
          complementaryCertificationId,
        });
        const certificationCourseId = buildV2CertificationResult({
          framework: Frameworks.DROIT,
          v2ComplementaryVoletPixBadgeId: droitBadge.id,
          v2ComplementaryVoletPixAcquired: false,
        });
        await databaseBuilder.commit();

        // when
        const certificate = await certificateForPdfRepository.getByCertificationCourseId({
          certificationCourseId,
          locale,
        });

        // then
        expect(certificate.certifiedBadges).to.deep.equal([]);
      });

      context('when the complementary certification has an external jury', function () {
        let eduBadgeAvance;
        let eduBadgeInitie;

        beforeEach(function () {
          const { id: complementaryCertificationId } = databaseBuilder.factory.buildComplementaryCertification({
            hasExternalJury: true,
          });
          eduBadgeAvance = databaseBuilder.factory.buildComplementaryCertificationBadge({
            complementaryCertificationId,
            level: 2,
            label: 'Pix+ Édu Avancé',
            imageUrl: 'https://images.pix.fr/edu-avance.svg',
            stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
            certificateMessage: 'Message avancé',
            temporaryCertificateMessage: 'Message temporaire avancé',
          });
          eduBadgeInitie = databaseBuilder.factory.buildComplementaryCertificationBadge({
            complementaryCertificationId,
            level: 1,
            label: 'Pix+ Édu Initié',
            imageUrl: 'https://images.pix.fr/edu-initie.svg',
            stickerUrl: 'https://images.pix.fr/edu-initie-sticker.pdf',
            certificateMessage: 'Message initié',
            temporaryCertificateMessage: 'Message temporaire initié',
          });
        });

        it('returns a temporary badge when the external jury has not answered yet', async function () {
          // given
          const certificationCourseId = buildV2CertificationResult({
            framework: Frameworks.EDU_1ER_DEGRE,
            v2ComplementaryVoletPixBadgeId: eduBadgeAvance.id,
            v2ComplementaryVoletPixAcquired: true,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await certificateForPdfRepository.getByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate.certifiedBadges).to.deep.equal([
            new CertifiedBadge({
              label: 'Pix+ Édu Avancé',
              imageUrl: 'https://images.pix.fr/edu-avance.svg',
              stickerUrl: 'https://images.pix.fr/edu-avance-sticker.pdf',
              isTemporaryBadge: true,
              message: 'Message temporaire avancé',
            }),
          ]);
        });

        it('returns the lowest level badge when both volets are acquired', async function () {
          // given
          const certificationCourseId = buildV2CertificationResult({
            framework: Frameworks.EDU_1ER_DEGRE,
            v2ComplementaryVoletPixBadgeId: eduBadgeAvance.id,
            v2ComplementaryVoletPixAcquired: true,
            v2EduVoletExterneBadgeId: eduBadgeInitie.id,
            v2EduVoletExterneAcquired: true,
          });
          await databaseBuilder.commit();

          // when
          const certificate = await certificateForPdfRepository.getByCertificationCourseId({
            certificationCourseId,
            locale,
          });

          // then
          expect(certificate.certifiedBadges).to.deep.equal([
            new CertifiedBadge({
              label: 'Pix+ Édu Initié',
              imageUrl: 'https://images.pix.fr/edu-initie.svg',
              stickerUrl: 'https://images.pix.fr/edu-initie-sticker.pdf',
              isTemporaryBadge: false,
              message: 'Message initié',
            }),
          ]);
        });
      });
    });
  });

  describe('#findBySessionId', function () {
    const locale = 'fr';
    const competence1 = { id: 'recComp1', index: '1.1', name_i18n: { fr: 'competence 1' } };
    const competence2 = { id: 'recComp2', index: '1.2', name_i18n: { fr: 'competence 2' } };
    let area;

    beforeEach(function () {
      area = domainBuilder.buildArea({
        id: 'recArea1',
        code: '1',
        competences: [
          { ...competence1, name: competence1.name_i18n[locale] },
          { ...competence2, name: competence2.name_i18n[locale] },
        ],
        title: 'titre test',
        frameworkId: 'Pix',
      });
      databaseBuilder.factory.learningContent.build(
        learningContentBuilder.fromAreas([{ ...area, title_i18n: { fr: area.title } }]),
      );
    });

    it('returns the validated certificates of the session ordered by certification course id', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      const { certificationCourseId: secondCertificationCourseId, certificationResult: secondCertificationResult } =
        buildSessionCertificationResult({
          sessionId,
          certificationCourseId: 2002,
          competenceMarks: [{ competenceId: competence2.id, level: 2 }],
        });
      const { certificationCourseId: firstCertificationCourseId, certificationResult: firstCertificationResult } =
        buildSessionCertificationResult({
          sessionId,
          certificationCourseId: 2001,
          competenceMarks: [{ competenceId: competence1.id, level: 4 }],
        });
      buildSessionCertificationResult({
        sessionId,
        certificationCourseId: 2003,
        status: CERTIFICATION_RESULT_STATUSES.REJECTED,
      });
      buildSessionCertificationResult({ sessionId: otherSessionId, certificationCourseId: 2004 });
      await databaseBuilder.commit();

      // when
      const certificates = await certificateForPdfRepository.findBySessionId({ sessionId, locale });

      // then
      expect(certificates.map(({ id }) => id)).to.deep.equal([firstCertificationCourseId, secondCertificationCourseId]);
      expect(certificates[0].resultCompetenceTree).to.deepEqualInstance(
        domainBuilder.buildResultCompetenceTree({
          id: `${firstCertificationCourseId}-${firstCertificationResult.id}`,
          competenceTree: domainBuilder.buildCompetenceTree({ areas: [area] }),
          competenceMarks: [
            domainBuilder.buildCompetenceMark({
              competenceId: competence1.id,
              competence_code: competence1.index,
              level: 4,
              score: 0,
            }),
          ],
        }),
      );
      expect(certificates[1].resultCompetenceTree).to.deepEqualInstance(
        domainBuilder.buildResultCompetenceTree({
          id: `${secondCertificationCourseId}-${secondCertificationResult.id}`,
          competenceTree: domainBuilder.buildCompetenceTree({ areas: [area] }),
          competenceMarks: [
            domainBuilder.buildCompetenceMark({
              competenceId: competence2.id,
              competence_code: competence2.index,
              level: 2,
              score: 0,
            }),
          ],
        }),
      );
    });

    it('returns an empty array when the session has no validated certificate', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      buildSessionCertificationResult({
        sessionId,
        certificationCourseId: 2001,
        status: PENDING_CERTIFICATION_RESULT_STATUS,
      });
      await databaseBuilder.commit();

      // when
      const certificates = await certificateForPdfRepository.findBySessionId({ sessionId, locale });

      // then
      expect(certificates).to.deep.equal([]);
    });
  });

  describe('#findMostRecentByLearners', function () {
    const locale = 'fr';
    const competence1 = { id: 'recComp1', index: '1.1', name_i18n: { fr: 'competence 1' } };
    let area;

    beforeEach(function () {
      area = domainBuilder.buildArea({
        id: 'recArea1',
        code: '1',
        competences: [{ ...competence1, name: competence1.name_i18n[locale] }],
        title: 'titre test',
        frameworkId: 'Pix',
      });
      databaseBuilder.factory.learningContent.build(
        learningContentBuilder.fromAreas([{ ...area, title_i18n: { fr: area.title } }]),
      );
    });

    it('returns the most recent validated certificate of each learner ordered by last name and first name', async function () {
      // given
      const zoeLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const adaLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const otherLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const { certificationResult: zoeCertificationResult } = buildLearnerCertificationResult({
        organizationLearnerId: zoeLearnerId,
        certificationCourseId: 3001,
        lastName: 'Zola',
        firstName: 'Zoé',
        startedAt: new Date('2025-01-01'),
        competenceMarks: [{ competenceId: competence1.id, level: 3 }],
      });
      buildLearnerCertificationResult({
        organizationLearnerId: adaLearnerId,
        certificationCourseId: 3002,
        lastName: 'Abel',
        firstName: 'Ada',
        startedAt: new Date('2024-01-01'),
      });
      buildLearnerCertificationResult({
        organizationLearnerId: adaLearnerId,
        certificationCourseId: 3003,
        lastName: 'Abel',
        firstName: 'Ada',
        startedAt: new Date('2025-01-01'),
      });
      buildLearnerCertificationResult({
        organizationLearnerId: adaLearnerId,
        certificationCourseId: 3004,
        lastName: 'Abel',
        firstName: 'Ada',
        startedAt: new Date('2026-01-01'),
        status: CERTIFICATION_RESULT_STATUSES.REJECTED,
      });
      buildLearnerCertificationResult({ organizationLearnerId: otherLearnerId, certificationCourseId: 3005 });
      await databaseBuilder.commit();

      // when
      const certificates = await certificateForPdfRepository.findMostRecentByLearners({
        learnerIds: [zoeLearnerId, adaLearnerId],
        locale,
      });

      // then
      expect(certificates.map(({ id }) => id)).to.deep.equal([3003, 3001]);
      expect(certificates[1].resultCompetenceTree).to.deepEqualInstance(
        domainBuilder.buildResultCompetenceTree({
          id: `3001-${zoeCertificationResult.id}`,
          competenceTree: domainBuilder.buildCompetenceTree({ areas: [area] }),
          competenceMarks: [
            domainBuilder.buildCompetenceMark({
              competenceId: competence1.id,
              competence_code: competence1.index,
              level: 3,
              score: 0,
            }),
          ],
        }),
      );
    });

    it('returns an empty array when the learners have no validated certificate', async function () {
      // given
      const learnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      buildLearnerCertificationResult({
        organizationLearnerId: learnerId,
        certificationCourseId: 3001,
        status: CERTIFICATION_RESULT_STATUSES.CANCELLED,
      });
      await databaseBuilder.commit();

      // when
      const certificates = await certificateForPdfRepository.findMostRecentByLearners({
        learnerIds: [learnerId],
        locale,
      });

      // then
      expect(certificates).to.deep.equal([]);
    });
  });
});

function buildLearnerCertificationResult({
  organizationLearnerId,
  certificationCourseId,
  status = CERTIFICATION_RESULT_STATUSES.VALIDATED,
  competenceMarks = [],
  ...certificationResultData
}) {
  databaseBuilder.factory.buildCertificationCourse({ id: certificationCourseId, version: AlgorithmEngineVersion.V2 });
  const certificationResult = databaseBuilder.factory.buildCertificationResult({
    algorithmEngineVersion: AlgorithmEngineVersion.V2,
    status,
    competenceMarks,
    ...certificationResultData,
  });
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResult.id,
    certificationCourseId,
    organizationLearnerId,
  });
  return { certificationResult };
}

function buildSessionCertificationResult({
  sessionId,
  certificationCourseId,
  status = CERTIFICATION_RESULT_STATUSES.VALIDATED,
  competenceMarks = [],
}) {
  databaseBuilder.factory.buildCertificationCourse({
    id: certificationCourseId,
    sessionId,
    version: AlgorithmEngineVersion.V2,
  });
  const certificationResult = databaseBuilder.factory.buildCertificationResult({
    algorithmEngineVersion: AlgorithmEngineVersion.V2,
    status,
    competenceMarks,
  });
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResult.id,
    certificationCourseId,
    sessionId,
  });
  return { certificationCourseId, certificationResult };
}

function buildV2CertificationResult(certificationResultData) {
  const { id: certificationCourseId } = databaseBuilder.factory.buildCertificationCourse({
    version: AlgorithmEngineVersion.V2,
  });
  const certificationResult = databaseBuilder.factory.buildCertificationResult({
    algorithmEngineVersion: AlgorithmEngineVersion.V2,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    ...certificationResultData,
  });
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResult.id,
    certificationCourseId,
  });
  return certificationCourseId;
}
