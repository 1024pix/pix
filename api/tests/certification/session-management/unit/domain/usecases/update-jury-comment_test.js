import { expect } from 'chai';
import sinon from 'sinon';

import { updateJuryComment } from '../../../../../../src/certification/session-management/domain/usecases/update-jury-comment.js';
import { CompetenceMark } from '../../../../../../src/certification/shared/domain/models/CompetenceMark.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { AssessmentResult } from '../../../../../../src/shared/domain/models/AssessmentResult.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | update-jury-comment', function () {
  beforeEach(function () {
    sinon.stub(DomainTransaction, 'execute').callsFake((callback) => {
      return callback();
    });
  });

  it('should save jury comment', async function () {
    // given
    const certificationCourseId = 123;
    const assessmentResultCommentByJury = 'Hello';
    const competenceMark = domainBuilder.buildCompetenceMark({});
    const oldAssessmentResult = domainBuilder.buildAssessmentResult({ id: 56, competenceMarks: [competenceMark] });
    const newAssessmentResult = domainBuilder.buildAssessmentResult({ id: 78, juryId: 456, commentByJury: 'Hello' });

    const courseAssessmentResultRepository = {
      getLatestAssessmentResult: sinon.stub().resolves(oldAssessmentResult),
    };
    const assessmentResultRepository = {
      save: sinon.stub().resolves(newAssessmentResult),
    };
    const sharedCompetenceMarkRepository = {
      save: sinon.stub().resolves(),
    };
    const certificationResultAdapter = {
      updateCommentByJury: sinon.stub().resolves(),
    };

    // when
    await updateJuryComment({
      certificationCourseId,
      assessmentResultCommentByJury,
      juryId: 456,
      assessmentResultRepository,
      sharedCompetenceMarkRepository,
      courseAssessmentResultRepository,
      certificationResultAdapter,
    });

    // then
    expect(courseAssessmentResultRepository.getLatestAssessmentResult).to.have.been.calledOnceWith({
      certificationCourseId,
    });
    expect(assessmentResultRepository.save).to.have.been.calledOnceWith({
      certificationCourseId,
      assessmentResult: sinon.match.instanceOf(AssessmentResult).and(
        sinon.match({
          ...oldAssessmentResult.clone,
          id: undefined,
          juryId: 456,
          commentByJury: assessmentResultCommentByJury,
        }),
      ),
    });
    expect(sharedCompetenceMarkRepository.save).to.have.been.calledOnceWith(
      sinon.match.instanceOf(CompetenceMark).and(
        sinon.match({
          ...competenceMark,
          assessmentResultId: newAssessmentResult.id,
        }),
      ),
    );
    expect(certificationResultAdapter.updateCommentByJury).to.have.been.calledOnceWithExactly({
      certificationCourseId,
      commentByJury: assessmentResultCommentByJury,
    });
  });

  context('when the certification course has no assessment result', function () {
    it('throws a NotFoundError and saves nothing', async function () {
      // given
      const certificationCourseId = 123;
      const courseAssessmentResultRepository = {
        getLatestAssessmentResult: sinon.stub(),
      };
      courseAssessmentResultRepository.getLatestAssessmentResult.withArgs({ certificationCourseId }).resolves(null);
      const assessmentResultRepository = { save: sinon.stub() };
      const sharedCompetenceMarkRepository = { save: sinon.stub() };
      const certificationResultAdapter = { updateCommentByJury: sinon.stub() };

      // when
      const error = await catchErr(updateJuryComment)({
        certificationCourseId,
        assessmentResultCommentByJury: 'Hello',
        juryId: 456,
        assessmentResultRepository,
        sharedCompetenceMarkRepository,
        courseAssessmentResultRepository,
        certificationResultAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      sinon.assert.notCalled(assessmentResultRepository.save);
      sinon.assert.notCalled(sharedCompetenceMarkRepository.save);
      sinon.assert.notCalled(certificationResultAdapter.updateCommentByJury);
    });
  });
});
