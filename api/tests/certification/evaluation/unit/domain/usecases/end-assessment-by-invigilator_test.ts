import { expect } from 'chai';
import sinon from 'sinon';

import type { AssessmentSheet } from '../../../../../../src/certification/evaluation/domain/models/AssessmentSheet.js';
import { endAssessmentByInvigilator } from '../../../../../../src/certification/evaluation/domain/usecases/end-assessment-by-invigilator.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  evaluation: {
    buildAssessmentSheet: ((data?: Partial<AssessmentSheet>) => AssessmentSheet) & {
      STATES: Record<string, string>;
    };
  };
};
const STATES = certificationDomainBuilder.evaluation.buildAssessmentSheet.STATES;

describe('Certification | Evaluation | Unit | Domain | UseCases | end-assessment-by-invigilator', function () {
  let supervisingEventsRepository: { notifyAssessmentChanged: sinon.SinonStub };

  beforeEach(function () {
    supervisingEventsRepository = { notifyAssessmentChanged: sinon.stub().resolves() };
  });

  it('should end the assessment and save its state when it is started', async function () {
    // given
    const assessmentSheet = certificationDomainBuilder.evaluation.buildAssessmentSheet({
      certificationCourseId: 123,
      state: STATES.STARTED,
    });
    const assessmentSheetRepository = {
      findByCertificationCourseId: sinon.stub(),
      updateStateIfStarted: sinon.stub().resolves(),
    };
    assessmentSheetRepository.findByCertificationCourseId.withArgs(123).resolves(assessmentSheet);

    // when
    await endAssessmentByInvigilator({
      certificationCourseId: 123,
      assessmentSheetRepository,
      supervisingEventsRepository,
    });

    // then
    expect(assessmentSheetRepository.updateStateIfStarted).to.have.been.calledOnceWithExactly(
      certificationDomainBuilder.evaluation.buildAssessmentSheet({
        ...assessmentSheet,
        state: STATES.ENDED_BY_INVIGILATOR,
      }),
    );
    expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.been.calledOnceWithExactly({
      assessmentId: assessmentSheet.assessmentId,
    });
    expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.been.calledAfter(
      assessmentSheetRepository.updateStateIfStarted,
    );
  });

  it('should not save the assessment when it is no longer started', async function () {
    // given
    const assessmentSheet = certificationDomainBuilder.evaluation.buildAssessmentSheet({
      certificationCourseId: 123,
      state: STATES.COMPLETED,
    });
    const assessmentSheetRepository = { findByCertificationCourseId: sinon.stub(), updateStateIfStarted: sinon.stub() };
    assessmentSheetRepository.findByCertificationCourseId.withArgs(123).resolves(assessmentSheet);

    // when
    await endAssessmentByInvigilator({
      certificationCourseId: 123,
      assessmentSheetRepository,
      supervisingEventsRepository,
    });

    // then
    expect(assessmentSheetRepository.updateStateIfStarted).to.have.callCount(0);
    expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.callCount(0);
  });

  it('should throw a NotFoundError when the assessment does not exist', async function () {
    // given
    const assessmentSheetRepository = { findByCertificationCourseId: sinon.stub(), updateStateIfStarted: sinon.stub() };
    assessmentSheetRepository.findByCertificationCourseId.withArgs(123).resolves(null);

    // when
    const error = await catchErr(endAssessmentByInvigilator)({
      certificationCourseId: 123,
      assessmentSheetRepository,
      supervisingEventsRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(assessmentSheetRepository.updateStateIfStarted).to.have.callCount(0);
    expect(supervisingEventsRepository.notifyAssessmentChanged).to.have.callCount(0);
  });
});
