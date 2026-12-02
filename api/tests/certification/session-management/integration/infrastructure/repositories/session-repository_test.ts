import { expect } from 'chai';
import type { Knex } from 'knex';

import { CertificationCourse } from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.js';
import * as sessionRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/session-repository.js';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants/abort-reasons.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

type CertificationCourseRow = { id: number; updatedAt: Date; abortReason: string | null };
type AssessmentRow = { id: number; updatedAt: Date; state: string };

const knexConn = knex as Knex;
// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourse>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Integration | Infrastructure | Repository | Session', function () {
  describe('#saveCertification', function () {
    it('should save the certification course and its assessment', async function () {
      // given
      const oldDate = new Date('2020-01-01');
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        abortReason: null,
        updatedAt: oldDate,
      });
      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        state: Assessment.states.STARTED,
        updatedAt: oldDate,
      });
      const otherCertificationCourse = databaseBuilder.factory.buildCertificationCourse({
        abortReason: null,
        updatedAt: oldDate,
      });
      const otherAssessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: otherCertificationCourse.id,
        state: Assessment.states.STARTED,
        updatedAt: oldDate,
      });
      await databaseBuilder.commit();

      const certificationCourseUpdatedAt = new Date('2026-12-02');
      const certificationCourseToSave = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        id: certificationCourse.id,
        updatedAt: certificationCourseUpdatedAt,
        abortReason: ABORT_REASONS.TECHNICAL,
        assessmentId: assessment.id,
        assessmentState: Assessment.states.ENDED_DUE_TO_FINALIZATION,
      });

      // when
      await sessionRepository.saveCertification({ certificationCourse: certificationCourseToSave });

      // then
      const certificationCourses = await knexConn<CertificationCourseRow>('certification-courses')
        .select('id', 'updatedAt', 'abortReason')
        .orderBy('id');
      expect(certificationCourses).to.deep.equal([
        { id: certificationCourse.id, updatedAt: certificationCourseUpdatedAt, abortReason: ABORT_REASONS.TECHNICAL },
        { id: otherCertificationCourse.id, updatedAt: oldDate, abortReason: null },
      ]);

      const savedAssessment = await knexConn<AssessmentRow>('assessments')
        .select('id', 'updatedAt', 'state')
        .where({ id: assessment.id })
        .first();
      expect(savedAssessment!.state).to.equal(Assessment.states.ENDED_DUE_TO_FINALIZATION);
      expect(savedAssessment!.updatedAt).to.be.above(oldDate);

      const untouchedAssessment = await knexConn<AssessmentRow>('assessments')
        .select('id', 'updatedAt', 'state')
        .where({ id: otherAssessment.id })
        .first();
      expect(untouchedAssessment).to.deep.equal({
        id: otherAssessment.id,
        updatedAt: oldDate,
        state: Assessment.states.STARTED,
      });
    });
  });
});
