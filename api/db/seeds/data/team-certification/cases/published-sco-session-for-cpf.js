import {
  ACCESS_MODALITIES,
  CERTIFICATION_RESULT_STATUSES,
} from '../../../../../src/certification/results/domain/constants.ts';
import { AlgorithmEngineVersion } from '../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { Assessment } from '../../../../../src/shared/domain/models/Assessment.js';
import { CommonCertificationVersions } from '../shared/common-certification-versions.js';
import { CommonOrganizations } from '../shared/common-organisations.js';
import {
  CPF_SCO_CERTIFICATION_CENTER_ID,
  PUBLISHED_SCO_CPF_SESSION,
  SHARED_ORGANIZATION_USER_ID,
} from '../shared/constants.js';
import buildCertificationResultForCourse from '../tools/build-certification-result-for-course.js';

const CERTIFICATION_CENTER_NAME = 'SCO CPF Certification Center';
const CORE_MAX_REACHABLE_LEVEL = 7;
const FRANCE_COMPETENCES_MIN_SCORE = 120;

const STUDENT = {
  firstName: 'Sophie',
  middleName: 'Anne',
  thirdName: 'Marie',
  lastName: 'Scolaire',
  sex: 'F',
  birthdate: '2010-04-12',
  birthINSEECode: '35238',
  birthplace: 'RENNES',
  birthCountry: 'FRANCE',
};

/**
 * --- CERTIFICATION CASE ---
 *
 * The goal here is to reproduce one certification case:
 *   - The certification center is SCO, linked to the SCO managing students organization
 *   - I'm a student with middle and third names (only known from my organization learner)
 *   - My session is published and my core certification is validated: it is declarable to the CPF
 */
export class PublishedScoSessionForCpfSeed {
  constructor({ databaseBuilder }) {
    this.databaseBuilder = databaseBuilder;
  }

  async create() {
    const { organization, organizationMember } = await CommonOrganizations.getScoManagingStudents({
      databaseBuilder: this.databaseBuilder,
    });
    this.#buildCertificationCenter({ organization, organizationMember });

    await CommonCertificationVersions.initCoreVersions({ databaseBuilder: this.databaseBuilder });
    const versionId = CommonCertificationVersions.coreVersion.currentVersionId;

    const now = new Date();

    this.databaseBuilder.factory.buildSession({
      id: PUBLISHED_SCO_CPF_SESSION,
      certificationCenterId: CPF_SCO_CERTIFICATION_CENTER_ID,
      certificationCenter: CERTIFICATION_CENTER_NAME,
      address: 'Rennes',
      room: '35A',
      examiner: 'Cé Péheff',
      date: now.toISOString().slice(0, 10),
      time: '10:00',
      description: 'SCO session with a published result declarable to the CPF',
      accessCode: 'SCOCPF',
      finalizedAt: now,
      publishedAt: now,
      version: AlgorithmEngineVersion.V3,
      createdBy: SHARED_ORGANIZATION_USER_ID,
    });

    this.databaseBuilder.factory.buildFinalizedSession({
      sessionId: PUBLISHED_SCO_CPF_SESSION,
      certificationCenterName: CERTIFICATION_CENTER_NAME,
      finalizedAt: now,
      isPublishable: true,
      publishedAt: now,
    });

    const user = this.databaseBuilder.factory.buildUser.withRawPassword({
      firstName: STUDENT.firstName,
      lastName: STUDENT.lastName,
      email: 'certif-cpf-sco@example.net',
    });

    const organizationLearnerId = this.databaseBuilder.factory.buildOrganizationLearner({
      userId: user.id,
      organizationId: organization.id,
      nationalStudentId: `INE${user.id}`,
      firstName: STUDENT.firstName,
      middleName: STUDENT.middleName,
      thirdName: STUDENT.thirdName,
      lastName: STUDENT.lastName,
      email: user.email,
      division: '3eme',
      sex: STUDENT.sex,
      birthdate: STUDENT.birthdate,
      isCertifiable: true,
      certifiableAt: now,
    }).id;

    const candidateId = this.databaseBuilder.factory.buildCertificationCandidate({
      firstName: STUDENT.firstName,
      lastName: STUDENT.lastName,
      sex: STUDENT.sex,
      birthdate: STUDENT.birthdate,
      birthINSEECode: STUDENT.birthINSEECode,
      birthCity: STUDENT.birthplace,
      birthCountry: STUDENT.birthCountry,
      sessionId: PUBLISHED_SCO_CPF_SESSION,
      userId: user.id,
      organizationLearnerId,
      authorizedToStartAt: now,
      reconciledAt: now,
      subscription: Frameworks.CORE,
    }).id;

    const certificationCourse = this.databaseBuilder.factory.buildCertificationCourse({
      createdAt: now,
      firstName: STUDENT.firstName,
      lastName: STUDENT.lastName,
      birthdate: STUDENT.birthdate,
      birthINSEECode: STUDENT.birthINSEECode,
      birthPostalCode: null,
      birthplace: STUDENT.birthplace,
      birthCountry: STUDENT.birthCountry,
      sex: STUDENT.sex,
      isPublished: true,
      version: AlgorithmEngineVersion.V3,
      userId: user.id,
      sessionId: PUBLISHED_SCO_CPF_SESSION,
      framework: Frameworks.CORE,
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
      pixScore: 275,
      status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
      reachedMeshIndex: 0,
      capacity: 1.0,
      versionId,
    });

    buildCertificationResultForCourse({
      databaseBuilder: this.databaseBuilder,
      certificationCourse,
      certificationCenter: CERTIFICATION_CENTER_NAME,
      accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
      middleName: STUDENT.middleName,
      thirdName: STUDENT.thirdName,
      nationalStudentId: `INE${user.id}`,
      deliveredAt: now,
      status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
      franceCompetencesMinScore: FRANCE_COMPETENCES_MIN_SCORE,
      maxReachableLevel: CORE_MAX_REACHABLE_LEVEL,
      reachedMeshIndex: 0,
      pixScore: 275,
      competenceMarks: null,
    });

    await this.databaseBuilder.commit();
  }

  #buildCertificationCenter({ organization, organizationMember }) {
    this.databaseBuilder.factory.buildCertificationCenter({
      id: CPF_SCO_CERTIFICATION_CENTER_ID,
      name: CERTIFICATION_CENTER_NAME,
      type: 'SCO',
      externalId: organization.externalId,
    });

    this.databaseBuilder.factory.buildCertificationCenterMembership({
      userId: organizationMember.id,
      certificationCenterId: CPF_SCO_CERTIFICATION_CENTER_ID,
    });
  }
}
