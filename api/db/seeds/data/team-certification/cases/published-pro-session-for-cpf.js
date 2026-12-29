import {
  ACCESS_MODALITIES,
  CERTIFICATION_RESULT_STATUSES,
} from '../../../../../src/certification/results/domain/constants.ts';
import { AlgorithmEngineVersion } from '../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { Assessment } from '../../../../../src/shared/domain/models/Assessment.js';
import {
  CLEA_COMPLEMENTARY_CERTIFICATION_ID,
  CLEA_V2_COMPLEMENTARY_CERTIFICATION_BADGE_ID,
  PIX_DROIT_COMPLEMENTARY_CERTIFICATION_ID,
} from '../../common/complementary-certification-builder.js';
import { CommonCertificationVersions } from '../shared/common-certification-versions.js';
import { CommonOrganizations } from '../shared/common-organisations.js';
import {
  CPF_PRO_CERTIFICATION_CENTER_ID,
  PUBLISHED_PRO_CPF_SESSION,
  SHARED_ORGANIZATION_USER_ID,
} from '../shared/constants.js';
import buildCertificationResultForCourse from '../tools/build-certification-result-for-course.js';

const CERTIFICATION_CENTER_NAME = 'PRO CPF Certification Center';
const CORE_MAX_REACHABLE_LEVEL = 7;
const PIX_DROIT_MAX_REACHABLE_LEVEL = 3;
const FRANCE_COMPETENCES_MIN_SCORE = 120;

const DEFAULT_IDENTITY = {
  sex: 'F',
  birthdate: '2000-10-30',
  birthINSEECode: '75115',
  birthPostalCode: null,
  birthplace: 'PARIS 15',
  birthCountry: 'FRANCE',
};

const CANDIDATES = [
  {
    identity: { firstName: 'Valérie', lastName: "D'Ok-Lasso" },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 312,
  },
  {
    identity: {
      firstName: 'Pablo',
      lastName: 'Étranger',
      birthINSEECode: '99134',
      birthplace: 'MADRID',
      birthCountry: 'ESPAGNE',
    },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 305,
  },
  {
    identity: {
      firstName: 'Paul',
      lastName: 'Postal',
      birthINSEECode: null,
      birthPostalCode: '69001',
      birthplace: 'LYON',
    },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 256,
  },
  {
    identity: { firstName: 'Clément', lastName: 'Clea' },
    framework: Frameworks.CLEA,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 350,
    hasAcquiredClea: true,
  },
  {
    identity: { firstName: 'Rémi', lastName: 'Rejet' },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.REJECTED,
    pixScore: 0,
  },
  {
    identity: { firstName: 'Annie', lastName: 'Annulée' },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.CANCELLED,
    pixScore: 180,
  },
  {
    identity: { firstName: 'Dominique', lastName: 'Droit' },
    framework: Frameworks.DROIT,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: null,
  },
  {
    identity: { firstName: 'Bertrand', lastName: 'Dupont2.' },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 340,
  },
  {
    identity: { firstName: 'Jean, Marc', lastName: 'Virgule' },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 260,
  },
  {
    identity: {
      firstName: 'Longin',
      lastName: 'De La Tour Du Pin Chambly De La Charce Montaigu Gouvernet Et Autres',
    },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 280,
  },
  {
    identity: { firstName: 'Mathusalem', lastName: 'Ancien', birthdate: '1899-12-31' },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 330,
  },
  {
    identity: { firstName: 'Sacha', lastName: 'Sous-Seuil' },
    framework: Frameworks.CORE,
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    pixScore: 255,
  },
];

/**
 * --- CERTIFICATION CASE ---
 *
 * The goal here is to reproduce one certification case:
 *   - The certification center is PRO with CLEA and Pix+ Droit habilitations
 *   - My session is published, with results covering the CPF declaration cases:
 *     - declarable (core, CLEA, birth place by INSEE code, postal code or foreign country)
 *     - out of CPF scope (rejected, cancelled, Pix+, score below the minimum of the RS code)
 *     - invalid for the CPF XSD (forbidden characters, too long name, birth year before 1900)
 */
export class PublishedProSessionForCpfSeed {
  constructor({ databaseBuilder }) {
    this.databaseBuilder = databaseBuilder;
  }

  async create() {
    const { organizationMember } = await CommonOrganizations.getPro({
      databaseBuilder: this.databaseBuilder,
    });
    this.#buildCertificationCenter({ organizationMember });

    await CommonCertificationVersions.initCoreVersions({ databaseBuilder: this.databaseBuilder });
    await CommonCertificationVersions.initPixPlusDroitVersion({ databaseBuilder: this.databaseBuilder });

    const now = new Date();

    this.databaseBuilder.factory.buildSession({
      id: PUBLISHED_PRO_CPF_SESSION,
      certificationCenterId: CPF_PRO_CERTIFICATION_CENTER_ID,
      certificationCenter: CERTIFICATION_CENTER_NAME,
      address: 'Lyon',
      room: '69C',
      examiner: 'Cé Péheff',
      date: now.toISOString().slice(0, 10),
      time: '14:00',
      description: 'PRO session with published results covering CPF declaration cases',
      accessCode: 'PROCPF',
      finalizedAt: now,
      publishedAt: now,
      version: AlgorithmEngineVersion.V3,
      createdBy: SHARED_ORGANIZATION_USER_ID,
    });

    this.databaseBuilder.factory.buildFinalizedSession({
      sessionId: PUBLISHED_PRO_CPF_SESSION,
      certificationCenterName: CERTIFICATION_CENTER_NAME,
      finalizedAt: now,
      isPublishable: true,
      publishedAt: now,
    });

    CANDIDATES.forEach((candidate, index) => {
      this.#buildPublishedCertification({ ...candidate, index, now });
    });

    await this.databaseBuilder.commit();
  }

  #buildCertificationCenter({ organizationMember }) {
    this.databaseBuilder.factory.buildCertificationCenter({
      id: CPF_PRO_CERTIFICATION_CENTER_ID,
      name: CERTIFICATION_CENTER_NAME,
      type: 'PRO',
      externalId: 'PRO_CPF_EXTERNAL_ID',
    });

    for (const complementaryCertificationId of [
      CLEA_COMPLEMENTARY_CERTIFICATION_ID,
      PIX_DROIT_COMPLEMENTARY_CERTIFICATION_ID,
    ]) {
      this.databaseBuilder.factory.buildComplementaryCertificationHabilitation({
        certificationCenterId: CPF_PRO_CERTIFICATION_CENTER_ID,
        complementaryCertificationId,
      });
    }

    this.databaseBuilder.factory.buildCertificationCenterMembership({
      userId: organizationMember.id,
      certificationCenterId: CPF_PRO_CERTIFICATION_CENTER_ID,
    });
  }

  #buildPublishedCertification({ identity, framework, status, pixScore, hasAcquiredClea = null, index, now }) {
    const { firstName, lastName, sex, birthdate, birthINSEECode, birthPostalCode, birthplace, birthCountry } = {
      ...DEFAULT_IDENTITY,
      ...identity,
    };
    const isPixPlusDroit = framework === Frameworks.DROIT;
    const versionId = isPixPlusDroit
      ? CommonCertificationVersions.pixPlusDroitVersion.currentVersionId
      : CommonCertificationVersions.coreVersion.currentVersionId;

    const user = this.databaseBuilder.factory.buildUser.withRawPassword({
      firstName,
      lastName,
      email: `certif-cpf-${index}@example.net`,
    });

    const candidateId = this.databaseBuilder.factory.buildCertificationCandidate({
      firstName,
      lastName,
      sex,
      birthdate,
      birthINSEECode,
      birthPostalCode,
      birthCity: birthplace,
      birthCountry,
      sessionId: PUBLISHED_PRO_CPF_SESSION,
      userId: user.id,
      authorizedToStartAt: now,
      billingMode: 'FREE',
      reconciledAt: now,
      subscription: framework,
    }).id;

    const certificationCourse = this.databaseBuilder.factory.buildCertificationCourse({
      createdAt: now,
      firstName,
      lastName,
      birthdate,
      birthINSEECode,
      birthPostalCode,
      birthplace,
      birthCountry,
      sex,
      isPublished: true,
      version: AlgorithmEngineVersion.V3,
      userId: user.id,
      sessionId: PUBLISHED_PRO_CPF_SESSION,
      framework,
      candidateId,
      versionId,
    });

    const assessmentId = this.databaseBuilder.factory.buildAssessment({
      userId: user.id,
      type: Assessment.types.CERTIFICATION,
      state: Assessment.states.COMPLETED,
      certificationCourseId: certificationCourse.id,
    }).id;

    this.databaseBuilder.factory.buildAssessmentResult.last({
      certificationCourseId: certificationCourse.id,
      assessmentId,
      pixScore,
      status,
      reachedMeshIndex: 0,
      capacity: 1.0,
      versionId,
    });

    const cleaBadgeId = hasAcquiredClea ? CLEA_V2_COMPLEMENTARY_CERTIFICATION_BADGE_ID : null;
    if (hasAcquiredClea) {
      const complementaryCertificationCourseId = this.databaseBuilder.factory.buildComplementaryCertificationCourse({
        certificationCourseId: certificationCourse.id,
        complementaryCertificationId: CLEA_COMPLEMENTARY_CERTIFICATION_ID,
        complementaryCertificationBadgeId: cleaBadgeId,
        createdAt: now,
      }).id;

      this.databaseBuilder.factory.buildComplementaryCertificationCourseResult({
        complementaryCertificationCourseId,
        complementaryCertificationBadgeId: cleaBadgeId,
        acquired: true,
      });
    }

    buildCertificationResultForCourse({
      databaseBuilder: this.databaseBuilder,
      certificationCourse,
      certificationCenter: CERTIFICATION_CENTER_NAME,
      accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE,
      deliveredAt: now,
      status,
      franceCompetencesMinScore: isPixPlusDroit ? null : FRANCE_COMPETENCES_MIN_SCORE,
      maxReachableLevel: isPixPlusDroit ? PIX_DROIT_MAX_REACHABLE_LEVEL : CORE_MAX_REACHABLE_LEVEL,
      reachedMeshIndex: 0,
      pixScore,
      competenceMarks: null,
      hasAcquiredClea,
      cleaBadgeId,
    });
  }
}
