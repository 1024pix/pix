import dayjs from 'dayjs';

import { PENDING_CERTIFICATION_RESULT_STATUS } from '../../../../../src/certification/results/domain/constants.ts';
import { AlgorithmEngineVersion } from '../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { Assessment } from '../../../../../src/shared/domain/models/Assessment.js';
import { CommonCertifiableUser } from '../shared/common-certifiable-user.js';
import { CommonCertificationVersions } from '../shared/common-certification-versions.js';
import { CommonOrganizations } from '../shared/common-organisations.js';
import {
  FINALIZED_PRO_CERTIFICATION_CENTER_ID,
  FINALIZED_PRO_SESSION,
  SHARED_ORGANIZATION_USER_ID,
} from '../shared/constants.js';
import buildCertificationResultForCourse from '../tools/build-certification-result-for-course.js';

const CERTIFICATION_CENTER_NAME = 'PRO Finalized Certification Center';

/**
 * --- CERTIFICATION CASE ---
 *
 * The goal here is to reproduce one certification case:
 *   - The certification center is PRO
 *   - I'm certif-success@example.net
 *   - My session is finalized but not published yet: my certification is waiting for results
 */
export class FinalizedProSeed {
  constructor({ databaseBuilder }) {
    this.databaseBuilder = databaseBuilder;
  }

  async create() {
    const { organizationMember } = await CommonOrganizations.getPro({
      databaseBuilder: this.databaseBuilder,
    });

    this.databaseBuilder.factory.buildCertificationCenter({
      id: FINALIZED_PRO_CERTIFICATION_CENTER_ID,
      name: CERTIFICATION_CENTER_NAME,
      type: 'PRO',
      externalId: 'PRO_FINALIZED_EXTERNAL_ID',
    });

    this.databaseBuilder.factory.buildCertificationCenterMembership({
      userId: organizationMember.id,
      certificationCenterId: FINALIZED_PRO_CERTIFICATION_CENTER_ID,
    });

    const {
      certifiableUsers: [user],
    } = await CommonCertifiableUser.getInstance({
      databaseBuilder: this.databaseBuilder,
    });

    await CommonCertificationVersions.initCoreVersions({
      databaseBuilder: this.databaseBuilder,
    });
    const versionId = CommonCertificationVersions.coreVersion.currentVersionId;

    const now = dayjs();

    this.databaseBuilder.factory.buildSession({
      id: FINALIZED_PRO_SESSION,
      certificationCenterId: FINALIZED_PRO_CERTIFICATION_CENTER_ID,
      certificationCenter: CERTIFICATION_CENTER_NAME,
      address: 'Lyon',
      room: '69B',
      examiner: 'Ella Ttente',
      date: now.format('YYYY-MM-DD'),
      time: '10:00',
      description: 'PRO session finalized, waiting for results',
      accessCode: 'PROFIN',
      finalizedAt: now.toDate(),
      publishedAt: null,
      version: AlgorithmEngineVersion.V3,
      createdBy: SHARED_ORGANIZATION_USER_ID,
    });

    this.databaseBuilder.factory.buildFinalizedSession({
      sessionId: FINALIZED_PRO_SESSION,
      certificationCenterName: CERTIFICATION_CENTER_NAME,
      finalizedAt: now.toDate(),
      isPublishable: true,
      publishedAt: null,
    });

    const candidateId = this.databaseBuilder.factory.buildCertificationCandidate({
      firstName: user.firstName,
      lastName: user.lastName,
      sex: 'F',
      birthdate: '2000-10-30',
      birthINSEECode: '75115',
      email: user.email,
      sessionId: FINALIZED_PRO_SESSION,
      userId: user.id,
      authorizedToStartAt: now.toDate(),
      billingMode: 'FREE',
      reconciledAt: now.toDate(),
      subscription: Frameworks.CORE,
    }).id;

    const certificationCourse = this.databaseBuilder.factory.buildCertificationCourse({
      createdAt: now.toDate(),
      firstName: user.firstName,
      lastName: user.lastName,
      birthdate: '2000-10-30',
      birthINSEECode: '75115',
      sex: 'F',
      isPublished: false,
      version: AlgorithmEngineVersion.V3,
      userId: user.id,
      sessionId: FINALIZED_PRO_SESSION,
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
      pixScore: 300,
      status: 'validated',
      reachedMeshIndex: 2,
      capacity: 1.0,
      versionId,
    });

    buildCertificationResultForCourse({
      databaseBuilder: this.databaseBuilder,
      certificationCourse,
      certificationCenter: CERTIFICATION_CENTER_NAME,
      deliveredAt: null,
      status: PENDING_CERTIFICATION_RESULT_STATUS,
      franceCompetencesMinScore: null,
      maxReachableLevel: null,
      reachedMeshIndex: null,
      pixScore: null,
      competenceMarks: null,
    });

    await this.databaseBuilder.commit();
  }
}
