import { expect } from 'chai';

import * as certificationEvaluationRepository from '../../../../../../src/certification/session-management/infrastructure/adapters/certification-evaluation-repository.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import CertificationCancelled from '../../../../../../src/shared/domain/events/deprecated/CertificationCancelled.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session Management | Integration | Infrastructure | Adapters | certification-evaluation-repository', function () {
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
