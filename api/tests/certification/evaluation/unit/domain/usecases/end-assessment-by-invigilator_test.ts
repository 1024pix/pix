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
  it('should end the assessment and save it when it is started', async function () {
    // given
    const now = new Date('2026-12-12T10:00:00Z');
    sinon.useFakeTimers({ now, toFake: ['Date'] });
    const assessmentSheet = certificationDomainBuilder.evaluation.buildAssessmentSheet({
      certificationCourseId: 123,
      state: STATES.STARTED,
      assessmentUpdatedAt: new Date('2021-10-29'),
    });
    const assessmentSheetRepository = { findByCertificationCourseId: sinon.stub(), update: sinon.stub().resolves() };
    assessmentSheetRepository.findByCertificationCourseId.withArgs(123).resolves(assessmentSheet);

    // when
    await endAssessmentByInvigilator({ certificationCourseId: 123, assessmentSheetRepository });

    // then
    expect(assessmentSheetRepository.update).to.have.been.calledOnceWithExactly(
      certificationDomainBuilder.evaluation.buildAssessmentSheet({
        certificationCourseId: 123,
        state: STATES.ENDED_BY_INVIGILATOR,
        assessmentUpdatedAt: now,
      }),
    );
  });

  it('should not save the assessment when it is no longer started', async function () {
    // given
    const assessmentSheet = certificationDomainBuilder.evaluation.buildAssessmentSheet({
      certificationCourseId: 123,
      state: STATES.COMPLETED,
    });
    const assessmentSheetRepository = { findByCertificationCourseId: sinon.stub(), update: sinon.stub() };
    assessmentSheetRepository.findByCertificationCourseId.withArgs(123).resolves(assessmentSheet);

    // when
    await endAssessmentByInvigilator({ certificationCourseId: 123, assessmentSheetRepository });

    // then
    expect(assessmentSheetRepository.update).to.have.callCount(0);
  });

  it('should throw a NotFoundError when the assessment does not exist', async function () {
    // given
    const assessmentSheetRepository = { findByCertificationCourseId: sinon.stub(), update: sinon.stub() };
    assessmentSheetRepository.findByCertificationCourseId.withArgs(123).resolves(null);

    // when
    const error = await catchErr(endAssessmentByInvigilator)({ certificationCourseId: 123, assessmentSheetRepository });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(assessmentSheetRepository.update).to.have.callCount(0);
  });
});
