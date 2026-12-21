import { expect } from 'chai';
import sinon from 'sinon';

import * as certificationEvaluationApi from '../../../../../../src/certification/evaluation/application/api/certification-evaluation-api.js';
import { usecases } from '../../../../../../src/certification/evaluation/domain/usecases/index.js';
import { JobTeam } from '../../../../../../src/shared/application/jobs/job-controller.js';
import {
  CORRELATION_METADATA,
  executeInContext,
  getCorrelationInfo,
} from '../../../../../../src/shared/infrastructure/execution-context-manager.js';

describe('Unit | Application | Certification | Evaluation | API', function () {
  describe('#getAssessmentLiveAlerts', function () {
    it('should call getAssessmentLiveAlerts usecase', async function () {
      // given
      const assessmentId = Symbol('assessmentId');
      const liveAlerts = Symbol('liveAlerts');
      sinon.stub(usecases, 'getAssessmentLiveAlerts').withArgs({ assessmentId }).resolves(liveAlerts);

      // when
      const result = await certificationEvaluationApi.getAssessmentLiveAlerts({ assessmentId });

      // then
      expect(result).to.equal(liveAlerts);
    });
  });

  describe('#rescoreV3Certifications', function () {
    it('scores the certifications of the events, each with its event', async function () {
      // given
      sinon.stub(usecases, 'scoreV3Certifications').resolves();
      const firstEvent = { certificationCourseId: 1 };
      const secondEvent = { certificationCourseId: 2 };

      // when
      await certificationEvaluationApi.rescoreV3Certifications({ events: [firstEvent, secondEvent] });

      // then
      expect(usecases.scoreV3Certifications).to.have.been.calledOnceWithExactly({
        certifications: [
          { certificationCourseId: 1, event: firstEvent },
          { certificationCourseId: 2, event: secondEvent },
        ],
      });
    });
  });

  describe('#endAssessmentByInvigilator', function () {
    it('should call endAssessmentByInvigilator usecase', async function () {
      // given
      sinon.stub(usecases, 'endAssessmentByInvigilator').resolves();

      // when
      await certificationEvaluationApi.endAssessmentByInvigilator({ certificationCourseId: 123 });

      // then
      expect(usecases.endAssessmentByInvigilator).to.have.been.calledOnceWithExactly({ certificationCourseId: 123 });
    });

    it('should add the certificationId as correlation info', async function () {
      // given
      let correlationInfo;
      sinon.stub(usecases, 'endAssessmentByInvigilator').callsFake(async () => {
        correlationInfo = getCorrelationInfo();
      });

      // when
      await executeInContext({}, () =>
        certificationEvaluationApi.endAssessmentByInvigilator({ certificationCourseId: 123 }),
      );

      // then
      expect(correlationInfo[CORRELATION_METADATA]).to.deep.equal({ certificationId: 123 });
    });
  });

  describe('#completeCertificationAssessment', function () {
    it('should call completeCertificationAssessment', async function () {
      // given
      const locale = Symbol('locale');
      const certificationCourseId = Symbol('certificationCourseId');
      sinon.stub(usecases, 'completeCertificationAssessment');

      // when
      await certificationEvaluationApi.completeCertificationAssessment({ certificationCourseId, locale });

      // then
      expect(usecases.completeCertificationAssessment).to.have.been.calledOnceWith({ locale, certificationCourseId });
    });

    it('should add the team and the certificationId as correlation info', async function () {
      // given
      let correlationInfo;
      sinon.stub(usecases, 'completeCertificationAssessment').callsFake(async () => {
        correlationInfo = getCorrelationInfo();
      });

      // when
      await executeInContext({}, () =>
        certificationEvaluationApi.completeCertificationAssessment({ certificationCourseId: 123, locale: 'fr' }),
      );

      // then
      expect(correlationInfo.team).to.equal(JobTeam.CERTIFICATION);
      expect(correlationInfo[CORRELATION_METADATA]).to.deep.equal({ certificationId: 123 });
    });
  });
});
