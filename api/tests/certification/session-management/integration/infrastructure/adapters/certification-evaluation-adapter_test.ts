import { expect } from 'chai';

import { CertificationJuryDone } from '../../../../../../src/certification/session-management/domain/events/CertificationJuryDone.js';
import * as certificationEvaluationAdapter from '../../../../../../src/certification/session-management/infrastructure/adapters/certification-evaluation-adapter.ts';
import { CERTIFICATION_ASSESSMENT_STATES } from '../../../../../../src/certification/shared/domain/constants.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import CertificationCancelled from '../../../../../../src/shared/domain/events/deprecated/CertificationCancelled.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session Management | Integration | Infrastructure | Adapters | certification-evaluation-adapter', function () {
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
      await certificationEvaluationAdapter.endAssessmentByInvigilator({
        certificationCourseId: certificationCourse.id,
      });

      // then
      const assessmentRow = await knex('assessments')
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
      const error = await catchErr(certificationEvaluationAdapter.rescoreV2Certification)({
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
      const error = await catchErr(certificationEvaluationAdapter.rescoreV3Certification)({
        event: certificationCancelledEvent,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect((error as NotFoundError).message).to.equal('No AssessmentSheet found for certificationCourseId 444');
    });
  });

  describe('#rescoreV3Certifications', function () {
    it('should trigger a rescoring of each certification', async function () {
      // given
      const certificationJuryDoneEvent = new CertificationJuryDone({ certificationCourseId: 444 });

      // when
      const error = await catchErr(certificationEvaluationAdapter.rescoreV3Certifications)({
        events: [certificationJuryDoneEvent],
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect((error as NotFoundError).message).to.equal('No AssessmentSheet found for certificationCourseId 444');
    });
  });
});
