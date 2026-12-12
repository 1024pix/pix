import { expect } from 'chai';
import type { Knex } from 'knex';

import * as certificationEvaluationRepository from '../../../../../../src/certification/session-management/infrastructure/adapters/certification-evaluation-repository.ts';
import { CERTIFICATION_ASSESSMENT_STATES } from '../../../../../../src/certification/shared/domain/constants.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import CertificationCancelled from '../../../../../../src/shared/domain/events/deprecated/CertificationCancelled.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const knexConn = knex as Knex;

describe('Certification | Session Management | Integration | Infrastructure | Adapters | certification-evaluation-repository', function () {
  describe('#endAssessmentByInvigilator', function () {
    it('should end the started assessment of the certification course', async function () {
      // given
      const candidate = databaseBuilder.factory.buildCertificationCandidate();
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId: candidate.sessionId,
        userId: candidate.userId,
        candidateId: candidate.id,
      });
      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });
      await databaseBuilder.commit();

      // when
      await certificationEvaluationRepository.endAssessmentByInvigilator({
        certificationCourseId: certificationCourse.id,
      });

      // then
      const assessmentRow = await knexConn('assessments')
        .select('state')
        .where({ id: assessment.id })
        .first<{ state: string }>();
      expect(assessmentRow.state).to.equal(CERTIFICATION_ASSESSMENT_STATES.ENDED_BY_INVIGILATOR);
    });
  });

  describe('#rescoreV2Certification', function () {
    it('should trigger a rescoring', async function () {
      // given
      const certificationCourseId = 444;
      const certificationCancelledEvent = new CertificationCancelled({ certificationCourseId, juryId: 555 });

      // when
      const error = await catchErr(certificationEvaluationRepository.rescoreV2Certification)({
        event: certificationCancelledEvent,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect((error as NotFoundError).message).to.equal(
        `Session does not exist for certificationCourseId ${certificationCourseId}`,
      );
    });
  });

  describe('#rescoreV3Certification', function () {
    it('should trigger a rescoring', async function () {
      // given
      const certificationCancelledEvent = new CertificationCancelled({ certificationCourseId: 444, juryId: 555 });

      // when
      const error = await catchErr(certificationEvaluationRepository.rescoreV3Certification)({
        event: certificationCancelledEvent,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect((error as NotFoundError).message).to.equal('No AssessmentSheet found for certificationCourseId 444');
    });
  });
});
